import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import type { CurrentUser } from "@/lib/auth";

export type FamilyChild = {
  id: string;
  firstName: string;
  levelId: string;
  levelSlug: string;
  levelLabel: string;
  stage: "primaire" | "secondaire";
  community: "fr" | "nl";
  regionId: string | null;
  regionSlug: string | null;
  /** Anniversaire (jour et mois seulement) : 1 crédit offert ce jour-là. */
  birthDay: number | null;
  birthMonth: number | null;
  guardianId: string;
  hasStudentAccount: boolean;
};

/** Élèves visibles par le compte : les enfants d'un parent, ou l'élève lui-même. */
export const getFamilyChildren = cache(async (user: CurrentUser): Promise<FamilyChild[]> => {
  if (user.role !== "parent" && user.role !== "student") return [];
  const db = await createClient();
  let q = db
    .from("children")
    .select("id, first_name, level_id, community, region_id, birth_day, birth_month, guardian_id, student_user_id, levels(slug, label, stage), regions(slug)")
    .is("archived_at", null)
    .order("created_at");
  q = user.role === "parent" ? q.eq("guardian_id", user.id) : q.eq("student_user_id", user.id);
  const { data } = await q;
  return (data ?? []).map((c) => ({
    id: c.id,
    firstName: c.first_name,
    levelId: c.level_id,
    levelSlug: c.levels?.slug ?? "",
    levelLabel: c.levels?.label ?? "",
    stage: (c.levels?.stage ?? "secondaire") as FamilyChild["stage"],
    community: c.community as FamilyChild["community"],
    regionId: c.region_id,
    regionSlug: c.regions?.slug ?? null,
    birthDay: c.birth_day,
    birthMonth: c.birth_month,
    guardianId: c.guardian_id,
    hasStudentAccount: Boolean(c.student_user_id),
  }));
});

export type CreditBalance = { available: number; reserved: number; guardianId: string | null };

/** Solde de la famille : celui du parent, ou celui du parent de l'élève connecté. */
export const getCreditBalance = cache(async (user: CurrentUser): Promise<CreditBalance> => {
  if (user.role !== "parent" && user.role !== "student") return { available: 0, reserved: 0, guardianId: null };
  const db = await createClient();
  let guardianId: string | null = user.id;
  if (user.role === "student") {
    const kids = await getFamilyChildren(user);
    guardianId = kids[0]?.guardianId ?? null;
  }
  if (!guardianId) return { available: 0, reserved: 0, guardianId: null };
  const { data } = await db.from("credit_accounts").select("available, reserved").eq("guardian_id", guardianId).maybeSingle();
  return { available: data?.available ?? 0, reserved: data?.reserved ?? 0, guardianId };
});

export type FamilyRequest = {
  id: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "expired";
  note: string | null;
  reason: string | null;
  createdAt: string;
  decidedAt: string | null;
  /** Crédits réservés par la demande (1 crédit = 1 heure), puis débités ou rendus. */
  credits: number;
  child: { id: string; firstName: string };
  course: {
    id: string;
    startsAt: string;
    endsAt: string;
    deadlineAt: string;
    status: "open" | "forming" | "confirmed" | "cancelled" | "completed";
    capacity: number;
    accepted: number;
    pending: number;
    subjectName: string | null;
    levelLabel: string | null;
    hasTeamsLink: boolean;
    cancelReason: string | null;
  };
  teacher: { id: string; name: string; slug: string | null };
  report: { topic: string; acquired: string; toReview: string; homework: string; publishedAt: string | null } | null;
  review: { rating: number; comment: string } | null;
};

/** Demandes et cours d'une famille (ou d'un seul élève), avec l'état du groupe. */
export const getFamilyRequests = cache(async (user: CurrentUser): Promise<FamilyRequest[]> => {
  const kids = await getFamilyChildren(user);
  if (!kids.length) return [];
  const db = createAdminClient();
  const childIds = kids.map((k) => k.id);
  const { data: rows } = await db
    .from("course_requests")
    .select(
      "id, status, note, reason, created_at, decided_at, child_id, course_id, credits, courses!inner(id, starts_at, ends_at, deadline_at, status, capacity, subject_id, level_id, teacher_id, teams_url, cancel_reason)",
    )
    .in("child_id", childIds)
    .order("created_at", { ascending: false })
    .limit(200);
  const list = rows ?? [];
  if (!list.length) return [];
  const courseIds = [...new Set(list.map((r) => r.course_id))];
  const teacherIds = [...new Set(list.map((r) => r.courses.teacher_id))];
  const [{ data: counts }, { data: teachers }, { data: reports }, { data: reviews }, ref] = await Promise.all([
    db.from("course_requests").select("course_id, status").in("course_id", courseIds).in("status", ["pending", "accepted"]),
    db.from("teacher_profiles").select("user_id, display_name, slug, status").in("user_id", teacherIds),
    db
      .from("course_reports")
      .select("course_id, child_id, topic, acquired, to_review, homework, published_at")
      .in("course_id", courseIds)
      .in("child_id", childIds)
      .eq("status", "published"),
    db.from("reviews").select("request_id, rating, comment").in("request_id", list.map((r) => r.id)),
    getReference(),
  ]);
  const tally = new Map<string, { accepted: number; pending: number }>();
  for (const c of counts ?? []) {
    const t = tally.get(c.course_id) ?? { accepted: 0, pending: 0 };
    if (c.status === "accepted") t.accepted++;
    else t.pending++;
    tally.set(c.course_id, t);
  }
  const teacherById = new Map((teachers ?? []).map((t) => [t.user_id, t]));
  const kidById = new Map(kids.map((k) => [k.id, k]));
  return list.map((r) => {
    const c = r.courses;
    const t = teacherById.get(c.teacher_id);
    const rep = (reports ?? []).find((x) => x.course_id === c.id && x.child_id === r.child_id);
    const rev = (reviews ?? []).find((x) => x.request_id === r.id);
    const counts = tally.get(c.id) ?? { accepted: 0, pending: 0 };
    return {
      id: r.id,
      status: r.status,
      note: r.note,
      reason: r.reason,
      createdAt: r.created_at,
      decidedAt: r.decided_at,
      credits: r.credits,
      child: { id: r.child_id, firstName: kidById.get(r.child_id)?.firstName ?? "" },
      course: {
        id: c.id,
        startsAt: c.starts_at,
        endsAt: c.ends_at,
        deadlineAt: c.deadline_at,
        status: c.status,
        capacity: c.capacity,
        accepted: counts.accepted,
        pending: counts.pending,
        subjectName: c.subject_id ? (ref.subjectById.get(c.subject_id)?.name ?? null) : null,
        levelLabel: c.level_id ? (ref.levelById.get(c.level_id)?.label ?? null) : null,
        hasTeamsLink: Boolean(c.teams_url),
        cancelReason: c.cancel_reason,
      },
      teacher: { id: c.teacher_id, name: t?.display_name ?? "Professeur", slug: t?.status === "approved" ? t.slug : null },
      report: rep ? { topic: rep.topic, acquired: rep.acquired, toReview: rep.to_review, homework: rep.homework, publishedAt: rep.published_at } : null,
      review: rev ? { rating: rev.rating, comment: rev.comment } : null,
    };
  });
});

/** Répartit les demandes pour l'affichage. */
export function splitRequests(list: FamilyRequest[], now = Date.now()) {
  const upcoming = list
    .filter((r) => r.status === "accepted" && r.course.status === "confirmed" && Date.parse(r.course.endsAt) > now)
    .sort((a, b) => a.course.startsAt.localeCompare(b.course.startsAt));
  const waiting = list
    .filter((r) => (r.status === "pending" || r.status === "accepted") && r.course.status === "forming")
    .sort((a, b) => a.course.startsAt.localeCompare(b.course.startsAt));
  const past = list
    .filter((r) => r.status === "accepted" && (r.course.status === "completed" || (r.course.status === "confirmed" && Date.parse(r.course.endsAt) <= now)))
    .sort((a, b) => b.course.startsAt.localeCompare(a.course.startsAt));
  const closed = list.filter((r) => !upcoming.includes(r) && !waiting.includes(r) && !past.includes(r));
  return { upcoming, waiting, past, closed };
}
