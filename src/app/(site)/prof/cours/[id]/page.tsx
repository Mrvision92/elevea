import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { capFirst, formatDateTime, formatDayLong, formatTime } from "@/lib/format";
import { m } from "@/i18n";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { Button, ButtonLink } from "@/components/ui/Button";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { CancelCourseForm, MaterialForm, ReportForm, RequestBoard, TeamsLinkForm } from "@/components/prof/forms";
import { deleteMaterial, markAttendance } from "../../actions";
import { getCourseForTeacher, getPendingRequests, requestNow } from "../../_data";

export const metadata: Metadata = { title: "Détail du cours", robots: { index: false } };

const attendanceLabel: Record<string, string> = { expected: "Attendu", present: "Présent", absent: "Absent", excused: "Excusé" };
const attendanceTone = { expected: "neutral", present: "success", absent: "danger", excused: "warning" } as const;

export default async function TeacherCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(["teacher"], `/prof/cours/${id}`);
  const course = await getCourseForTeacher(id, user.id);
  if (!course) notFound();
  const db = createAdminClient();
  const [ref, pending, roster, attendance, reports, materials] = await Promise.all([
    getReference(),
    getPendingRequests(user.id, course.id),
    db
      .from("course_requests")
      .select("id, child_id, note, decided_at, children(first_name, level_id, community)")
      .eq("course_id", course.id)
      .eq("status", "accepted")
      .order("decided_at"),
    db.from("attendance").select("child_id, status, joined_at").eq("course_id", course.id),
    db.from("course_reports").select("child_id, topic, acquired, to_review, homework, status").eq("course_id", course.id),
    db.from("materials").select("id, title, storage_path, size_bytes, created_at").eq("course_id", course.id).order("created_at"),
  ]);

  const signed = materials.data?.length
    ? (await db.storage.from("supports").createSignedUrls(materials.data.map((x) => x.storage_path), 600)).data ?? []
    : [];
  const subject = course.subjectId ? ref.subjectById.get(course.subjectId) : null;
  const level = course.levelId ? ref.levelById.get(course.levelId) : null;
  const now = requestNow();
  const starts = new Date(course.startsAt).getTime();
  const ends = new Date(course.endsAt).getTime();
  const isConfirmed = course.status === "confirmed" || course.status === "completed";
  const ended = ends <= now;
  const displayStatus = course.status === "confirmed" && ended ? "completed" : course.status;
  const canAttend = isConfirmed && now >= starts - 30 * 60_000;
  const canCancel = (course.status === "forming" || course.status === "confirmed") && !ended;
  const attendanceBy = new Map((attendance.data ?? []).map((a) => [a.child_id, a]));
  const reportBy = new Map((reports.data ?? []).map((r) => [r.child_id, r]));

  return (
    <div className="grid gap-8">
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/prof/cours" className="hover:text-ink">
          Mes cours
        </Link>
        <span aria-hidden> / </span>
        <span className="text-ink-2">Détail</span>
      </nav>
      <PageHeader
        eyebrow={<Badge tone={displayStatus === "confirmed" ? "success" : displayStatus === "cancelled" ? "danger" : displayStatus === "forming" ? "brand" : "neutral"}>{m.slotStatus[displayStatus]}</Badge>}
        title={
          <span className="tnum">
            {capFirst(formatDayLong(course.startsAt))}
            <span className="block text-ink-2 sm:inline">
              <span className="hidden sm:inline"> · </span>
              {formatTime(course.startsAt)}–{formatTime(course.endsAt)}
            </span>
          </span>
        }
        lead={subject && level ? `${subject.name} · ${level.label} · ${m.communities[subject.community]}` : "Créneau libre : aucun élève pour l'instant."}
        actions={
          isConfirmed ? (
            <ButtonLink href={`/classe/${course.id}`} variant="secondary" size="sm">
              Salle de cours
            </ButtonLink>
          ) : null
        }
      />

      {course.status === "cancelled" ? (
        <Notice tone="danger" title="Cours annulé">
          {course.cancelReason === "not_enough_students"
            ? "Le groupe n'a pas atteint 4 élèves avant l'échéance. Les crédits réservés ont été rendus aux familles."
            : course.cancelReason === "closed_by_teacher"
              ? "Vous avez fermé ce créneau."
              : `Motif : ${course.cancelReason ?? "—"}. Les familles ont été prévenues et leurs crédits rendus.`}
        </Notice>
      ) : null}

      {course.status === "forming" ? (
        <Notice tone="info" title={`${course.accepted}/${course.capacity} élèves acceptés`}>
          Le cours sera validé au {course.capacity}e élève accepté. Échéance : {formatDateTime(course.deadlineAt)} ; sans {course.capacity} élèves à cette date, il est annulé et les crédits rendus.
        </Notice>
      ) : null}

      {pending.length && course.status === "forming" ? (
        <section aria-labelledby="demandes">
          <h2 id="demandes" className="mb-3 text-lg font-semibold text-ink">
            Demandes en attente
          </h2>
          <RequestBoard
            groups={[
              {
                courseId: course.id,
                when: capFirst(formatDayLong(course.startsAt)),
                time: `${formatTime(course.startsAt)}–${formatTime(course.endsAt)}`,
                label: subject && level ? `${subject.name} · ${level.label}` : "",
                deadline: formatDateTime(course.deadlineAt),
                accepted: course.accepted,
                pending: course.pending,
                capacity: course.capacity,
                requests: pending.map((r) => ({
                  id: r.id,
                  firstName: r.childFirstName,
                  detail: [ref.levelById.get(r.levelId)?.label, m.communities[r.community]].filter(Boolean).join(" · "),
                  note: r.note,
                  requestedAt: `le ${formatDateTime(r.createdAt)}`,
                })),
              },
            ]}
          />
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="grid content-start gap-6 lg:col-span-7">
          <Panel title="Élèves du groupe" action={<GroupMeter accepted={course.accepted} pending={course.status === "forming" ? course.pending : 0} capacity={course.capacity} />}>
            {roster.data?.length ? (
              <ul className="divide-y divide-line">
                {roster.data.map((r) => {
                  const a = attendanceBy.get(r.child_id);
                  const st = (a?.status ?? "expected") as keyof typeof attendanceTone;
                  return (
                    <li key={r.id} className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                      <div>
                        <p className="font-semibold text-ink">
                          {r.children?.first_name}{" "}
                          {canAttend ? <Badge tone={attendanceTone[st]}>{attendanceLabel[st]}</Badge> : null}
                        </p>
                        <p className="text-sm text-ink-2">{ref.levelById.get(r.children?.level_id ?? "")?.label}</p>
                        {a?.joined_at ? <p className="text-xs text-muted">A rejoint Teams à {formatTime(a.joined_at)}</p> : null}
                        {r.note ? <p className="mt-1 text-sm text-ink-2">« {r.note} »</p> : null}
                      </div>
                      {canAttend ? (
                        <div className="flex gap-1.5" role="group" aria-label={`Présence de ${r.children?.first_name}`}>
                          {(["present", "absent", "excused"] as const).map((s) => (
                            <form key={s} action={markAttendance}>
                              <input type="hidden" name="course" value={course.id} />
                              <input type="hidden" name="child" value={r.child_id} />
                              <input type="hidden" name="status" value={s} />
                              <Button type="submit" size="sm" variant={st === s ? "primary" : "secondary"} aria-pressed={st === s}>
                                {attendanceLabel[s]}
                              </Button>
                            </form>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState title="Aucun élève accepté">Les élèves acceptés apparaîtront ici.</EmptyState>
            )}
          </Panel>

          {isConfirmed && roster.data?.length && now >= starts ? (
            <Panel title="Comptes rendus">
              <p className="mb-4 text-sm text-ink-2">Quelques lignes par élève, visibles par l&apos;élève et sa famille une fois publiées.</p>
              <div className="grid gap-4">
                {roster.data.map((r) => {
                  const rep = reportBy.get(r.child_id);
                  return (
                    <details key={r.id} className="group rounded-2xl bg-surface p-4" open={!rep && ended}>
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                        {r.children?.first_name}
                        <Badge tone={rep?.status === "published" ? "success" : rep ? "warning" : "outline"}>
                          {rep?.status === "published" ? "Publié" : rep ? "Brouillon" : "À écrire"}
                        </Badge>
                      </summary>
                      <div className="mt-4">
                        <ReportForm
                          courseId={course.id}
                          childId={r.child_id}
                          firstName={r.children?.first_name ?? "l'élève"}
                          published={rep?.status === "published"}
                          canPublish
                          initial={{ topic: rep?.topic ?? "", acquired: rep?.acquired ?? "", to_review: rep?.to_review ?? "", homework: rep?.homework ?? "" }}
                        />
                      </div>
                    </details>
                  );
                })}
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="grid content-start gap-6 lg:col-span-5">
          {course.status === "confirmed" && !ended ? (
            <Panel title="Réunion Teams" id="teams">
              {!course.teamsUrl ? (
                <Notice tone="warning" className="mb-4">
                  Le cours est validé : collez le lien de la réunion pour que les élèves puissent la rejoindre.
                </Notice>
              ) : null}
              <TeamsLinkForm courseId={course.id} current={course.teamsUrl} />
            </Panel>
          ) : null}

          {course.status !== "cancelled" && course.status !== "open" ? (
            <Panel title="Supports PDF">
              {materials.data?.length ? (
                <ul className="mb-5 divide-y divide-line">
                  {materials.data.map((mat, i) => (
                    <li key={mat.id} className="flex items-center justify-between gap-3 py-1">
                      <a href={signed[i]?.signedUrl ?? "#"} target="_blank" rel="noreferrer" className="min-w-0 truncate py-3 text-sm font-semibold text-brand hover:underline">
                        {mat.title}
                      </a>
                      <form action={deleteMaterial}>
                        <input type="hidden" name="material" value={mat.id} />
                        <Button type="submit" size="sm" variant="ghost" aria-label={`Supprimer ${mat.title}`}>
                          Supprimer
                        </Button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : null}
              <MaterialForm courseId={course.id} />
            </Panel>
          ) : null}

          {canCancel ? (
            <Panel title="Annulation">
              <p className="mb-3 text-sm text-ink-2">
                {course.status === "confirmed"
                  ? "Annuler un cours validé pénalise 4 familles : à réserver aux vrais empêchements."
                  : "Vous pouvez annuler ce groupe tant qu'il n'est pas terminé."}
              </p>
              <CancelCourseForm courseId={course.id} confirmed={course.status === "confirmed"} />
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
