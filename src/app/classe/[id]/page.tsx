import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser, homeForRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { capFirst, formatDayLong, formatTime } from "@/lib/format";
import { Wordmark } from "@/components/site/Wordmark";
import { Classroom, type BoardSnapshot } from "@/components/classroom/Classroom";

export const metadata: Metadata = { title: "Salle de cours", robots: { index: false } };

type Join = { allowed: boolean; role?: "teacher" | "student" | "guardian"; opens_at?: string; closes_at?: string; open?: boolean; has_link?: boolean; teams_url?: string | null };

export default async function ClassroomPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/connexion?next=/classe/${id}`);
  const supabase = await createClient();
  const { data: joinData } = await supabase.rpc("get_course_join", { p_course: id });
  const join = (joinData ?? { allowed: false }) as Join;
  if (!join.allowed || !join.role) {
    return (
      <main id="contenu" className="container-page max-w-xl py-16">
        <h1 className="text-3xl font-semibold text-ink">Salle de cours</h1>
        <p className="mt-3 text-ink-2">
          Cette salle est réservée au professeur et aux 4 élèves confirmés du cours. Elle s&apos;ouvre quand le cours est validé.
        </p>
        <Link href={homeForRole[user.role]} className="mt-6 inline-block font-semibold text-brand hover:underline">Retour à mon espace</Link>
      </main>
    );
  }

  const admin = createAdminClient();
  const [{ data: course }, ref, { data: roster }, { data: snapshot }, { data: materials }] = await Promise.all([
    admin.from("courses").select("id, teacher_id, starts_at, ends_at, status, subject_id, level_id").eq("id", id).single(),
    getReference(),
    supabase.rpc("course_roster", { p_course: id }),
    supabase.rpc("board_snapshot", { p_course: id }),
    admin.from("materials").select("id, title, size_bytes, created_at").eq("course_id", id).order("created_at"),
  ]);
  if (!course) notFound();
  const { data: teacher } = await admin.from("teacher_profiles").select("display_name").eq("user_id", course.teacher_id).single();
  const subject = course.subject_id ? ref.subjectById.get(course.subject_id)?.name : null;
  const level = course.level_id ? ref.levelById.get(course.level_id)?.label : null;
  const myChildId = user.role === "student" ? user.childId : null;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-3 px-4">
          <Link href={homeForRole[user.role]} className="-ml-2 flex h-11 items-center gap-2 rounded-full px-2 text-sm font-semibold text-ink-2 hover:text-ink">
            <span aria-hidden>←</span>
            <span className="hidden sm:inline"><Wordmark /></span>
            <span className="sm:hidden">Mon espace</span>
          </Link>
          <h1 className="min-w-0 truncate text-right text-sm font-normal text-ink-2">
            <span className="sr-only">Salle de cours : </span>
            <span className="font-semibold text-ink">{[subject, level].filter(Boolean).join(" · ")}</span>
            <span className="hidden md:inline"> · {capFirst(formatDayLong(course.starts_at))} · {formatTime(course.starts_at)}–{formatTime(course.ends_at)}</span>
          </h1>
        </div>
      </header>
      <main id="contenu" className="flex flex-1 flex-col">
        <Classroom
          courseId={course.id}
          role={join.role}
          userId={user.id}
          userLabel={user.role === "teacher" ? teacher?.display_name ?? "Prof" : user.firstName || "Élève"}
          myChildId={myChildId}
          teacherName={teacher?.display_name ?? "Professeur"}
          startsAt={course.starts_at}
          endsAt={course.ends_at}
          opensAt={join.opens_at!}
          closesAt={join.closes_at!}
          open={Boolean(join.open)}
          hasLink={Boolean(join.has_link)}
          teamsBlocked={sp.teams === "ferme"}
          roster={(roster ?? []).map((r) => ({ childId: r.child_id, firstName: r.first_name, level: r.level_label, joinedAt: r.joined_at, attendance: r.attendance }))}
          materials={(materials ?? []).map((m) => ({ id: m.id, title: m.title, sizeBytes: m.size_bytes }))}
          snapshot={(snapshot ?? { rev: 0, controller_child_id: null, items: [] }) as BoardSnapshot}
        />
      </main>
    </div>
  );
}
