import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type TeacherCourse = {
  id: string;
  startsAt: string;
  endsAt: string;
  deadlineAt: string;
  status: "open" | "forming" | "confirmed" | "cancelled" | "completed";
  subjectId: string | null;
  levelId: string | null;
  capacity: number;
  teamsUrl: string | null;
  cancelReason: string | null;
  accepted: number;
  pending: number;
};

const COURSE_COLUMNS =
  "id, starts_at, ends_at, deadline_at, status, subject_id, level_id, capacity, teams_url, cancel_reason, course_requests(status)";

type Row = {
  id: string;
  starts_at: string;
  ends_at: string;
  deadline_at: string;
  status: TeacherCourse["status"];
  subject_id: string | null;
  level_id: string | null;
  capacity: number;
  teams_url: string | null;
  cancel_reason: string | null;
  course_requests: { status: string }[] | null;
};

function map(r: Row): TeacherCourse {
  const reqs = r.course_requests ?? [];
  return {
    id: r.id,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    deadlineAt: r.deadline_at,
    status: r.status,
    subjectId: r.subject_id,
    levelId: r.level_id,
    capacity: r.capacity,
    teamsUrl: r.teams_url,
    cancelReason: r.cancel_reason,
    accepted: reqs.filter((q) => q.status === "accepted").length,
    pending: reqs.filter((q) => q.status === "pending").length,
  };
}

/** Cours d'un professeur ayant (eu) des élèves : en formation, validés, terminés, annulés. */
export async function getTeacherCourses(teacherId: string): Promise<{ upcoming: TeacherCourse[]; past: TeacherCourse[] }> {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const [up, past] = await Promise.all([
    db
      .from("courses")
      .select(COURSE_COLUMNS)
      .eq("teacher_id", teacherId)
      .in("status", ["forming", "confirmed"])
      .gt("ends_at", now)
      .order("starts_at")
      .limit(100),
    db
      .from("courses")
      .select(COURSE_COLUMNS)
      .eq("teacher_id", teacherId)
      .or(`status.eq.completed,and(status.eq.confirmed,ends_at.lte.${now}),and(status.eq.cancelled,subject_id.not.is.null)`)
      .order("starts_at", { ascending: false })
      .limit(60),
  ]);
  return { upcoming: ((up.data ?? []) as Row[]).map(map), past: ((past.data ?? []) as Row[]).map(map) };
}

/** Créneaux à venir (libres, en formation, validés) et créneaux fermés encore réouvrables. */
export async function getTeacherSchedule(teacherId: string): Promise<TeacherCourse[]> {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { data } = await db
    .from("courses")
    .select(COURSE_COLUMNS)
    .eq("teacher_id", teacherId)
    .gt("starts_at", now)
    .or("status.in.(open,forming,confirmed),cancel_reason.eq.closed_by_teacher")
    .order("starts_at")
    .limit(200);
  return ((data ?? []) as Row[]).map(map);
}

export async function getCourseForTeacher(courseId: string, teacherId: string): Promise<TeacherCourse | null> {
  if (!/^[0-9a-f-]{36}$/.test(courseId)) return null;
  const { data } = await createAdminClient()
    .from("courses")
    .select(COURSE_COLUMNS)
    .eq("id", courseId)
    .eq("teacher_id", teacherId)
    .maybeSingle();
  return data ? map(data as Row) : null;
}

export type PendingRequest = {
  id: string;
  courseId: string;
  childFirstName: string;
  levelId: string;
  community: string;
  subjectId: string | null;
  note: string | null;
  createdAt: string;
};

/** Demandes en attente sur les cours du professeur (sans aucune donnée du parent). */
export async function getPendingRequests(teacherId: string, courseId?: string): Promise<PendingRequest[]> {
  let q = createAdminClient()
    .from("course_requests")
    .select("id, course_id, note, created_at, children(first_name, level_id, community), courses!inner(teacher_id, subject_id)")
    .eq("status", "pending")
    .eq("courses.teacher_id", teacherId)
    .order("created_at");
  if (courseId) q = q.eq("course_id", courseId);
  const { data } = await q;
  return (data ?? []).map((r) => ({
    id: r.id,
    courseId: r.course_id,
    childFirstName: r.children?.first_name ?? "Élève",
    levelId: r.children?.level_id ?? "",
    community: r.children?.community ?? "fr",
    subjectId: r.courses?.subject_id ?? null,
    note: r.note,
    createdAt: r.created_at,
  }));
}

export const teacherStatusLabel: Record<string, string> = {
  draft: "Brouillon",
  in_review: "En vérification",
  approved: "Fiche publiée",
  changes_requested: "Modifications demandées",
  suspended: "Suspendue",
};

/** Heure de la requête (rendu serveur dynamique). */
export function requestNow(): number {
  return Date.now();
}
