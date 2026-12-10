import Link from "next/link";
import type { FamilyRequest } from "@/lib/family";
import { m } from "@/i18n";
import { capFirst, formatDateTime, formatDayLong, formatTime } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { buttonClass } from "@/components/ui/Button";
import { CancelRequestButton, ReviewForm } from "./RequestActions";
import { nowMs } from "@/lib/clock";

const JOIN_BEFORE_MS = 15 * 60_000;

/** Une demande ou un cours, vu par la famille (parent : « vous », élève : « tu »). */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function RequestCard({ r, student, showChild }: { r: FamilyRequest; student: boolean; showChild: boolean }) {
  const now = nowMs();
  const start = Date.parse(r.course.startsAt);
  const end = Date.parse(r.course.endsAt);
  const confirmed = r.status === "accepted" && r.course.status === "confirmed";
  const forming = (r.status === "pending" || r.status === "accepted") && r.course.status === "forming";
  const past = r.status === "accepted" && (r.course.status === "completed" || (confirmed && end <= now));
  const joinOpen = confirmed && now >= start - JOIN_BEFORE_MS && now <= end;
  const many = r.credits > 1;
  const held = many ? `${r.credits} crédits sont réservés` : "1 crédit est réservé";
  const back = many ? `les ${r.credits} crédits réservés ont été rendus` : "le crédit réservé a été rendu";
  const title = [r.course.subjectName, r.course.levelLabel].filter(Boolean).join(" · ") || "Cours";

  let badge: { tone: "brand" | "success" | "warning" | "neutral" | "danger"; label: string };
  if (past) badge = { tone: "neutral", label: "Terminé" };
  else if (confirmed) badge = { tone: "success", label: "Cours validé" };
  else if (forming && r.status === "accepted") badge = { tone: "brand", label: "Acceptée · groupe en formation" };
  else if (forming) badge = { tone: "warning", label: m.requestStatus.pending! };
  else badge = { tone: r.status === "declined" ? "danger" : "neutral", label: m.requestStatus[r.status] ?? r.status };

  return (
    <article className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted tnum">
            {capFirst(formatDayLong(r.course.startsAt))} · {formatTime(r.course.startsAt)}–{formatTime(r.course.endsAt)}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-ink">{title}</h3>
          <p className="text-sm text-ink-2">
            avec{" "}
            {r.teacher.slug ? (
              <Link href={`/professeurs/${r.teacher.slug}`} className="font-medium underline-offset-4 hover:underline">{r.teacher.name}</Link>
            ) : (
              r.teacher.name
            )}
            {showChild ? <> · pour <strong className="font-semibold text-ink">{r.child.firstName}</strong></> : null}
          </p>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {forming ? (
        <div className="mt-4 grid gap-3 border-t border-line pt-4">
          <GroupMeter accepted={r.course.accepted} pending={r.course.pending} capacity={r.course.capacity} />
          <p className="text-sm text-ink-2">
            {r.status === "pending"
              ? student
                ? `${r.teacher.name} n'a pas encore répondu. ${held} sur le solde familial.`
                : `${r.teacher.name} n'a pas encore répondu. ${held}, rien n'est débité.`
              : student
                ? "Tu es accepté·e. Le cours est validé dès que le 4e élève est accepté."
                : `Votre enfant est accepté. Le cours est validé dès que le 4e élève est accepté ; ${many ? "les crédits sont débités" : "le crédit est débité"} à ce moment-là.`}{" "}
            Sans groupe complet le {formatDateTime(r.course.deadlineAt)}, le cours est annulé et {many ? "les crédits rendus" : "le crédit rendu"}.
          </p>
          <CancelRequestButton requestId={r.id} student={student} />
        </div>
      ) : null}

      {confirmed && !past ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {joinOpen ? (
            r.course.hasTeamsLink ? (
              <a href={`/classe/${r.course.id}/teams`} className={buttonClass("primary", "md")} target="_blank" rel="noopener">
                Rejoindre sur Teams
              </a>
            ) : (
              <p className="text-sm font-medium text-warning">Le professeur n&apos;a pas encore ajouté le lien Teams.</p>
            )
          ) : (
            <p className="text-sm text-ink-2">
              Le lien Teams apparaît ici et dans la salle de cours à partir de {formatTime(new Date(start - JOIN_BEFORE_MS).toISOString())} le jour du cours.
            </p>
          )}
          <Link href={`/classe/${r.course.id}`} className={buttonClass("secondary", "md")}>Salle de cours</Link>
        </div>
      ) : null}

      {past ? (
        <div className="mt-4 grid gap-4 border-t border-line pt-4">
          {r.report ? (
            <div className="grid gap-2 text-[0.9375rem]">
              <p className="font-semibold text-ink">Compte rendu : {r.report.topic}</p>
              <p><span className="font-semibold text-success">Acquis · </span><span className="text-ink-2">{r.report.acquired}</span></p>
              <p><span className="font-semibold text-warning">À revoir · </span><span className="text-ink-2">{r.report.toReview}</span></p>
              {r.report.homework ? <p><span className="font-semibold text-ink">Travail conseillé · </span><span className="text-ink-2">{r.report.homework}</span></p> : null}
            </div>
          ) : (
            <p className="text-sm text-muted">Le compte rendu du professeur n&apos;est pas encore publié.</p>
          )}
          {r.review ? (
            <p className="text-sm text-ink-2">
              {student ? "Ton avis" : "Votre avis"} : <span className="font-semibold text-ink tnum">{r.review.rating}/5</span>
              {r.review.comment ? ` — « ${r.review.comment} »` : ""}
            </p>
          ) : (
            <ReviewForm requestId={r.id} teacherName={r.teacher.name} student={student} />
          )}
        </div>
      ) : null}

      {!forming && !confirmed && !past ? (
        <p className="mt-3 text-sm text-ink-2">
          {r.status === "expired"
            ? `Le groupe n'a pas atteint 4 élèves à temps : ${back}.`
            : r.status === "declined"
              ? `${r.reason ? `Motif : ${r.reason}. ` : ""}${cap(back)}.`
              : r.course.status === "cancelled"
                ? `Cours annulé${r.course.cancelReason ? ` : ${r.course.cancelReason}` : ""}. ${cap(back)}.`
                : `${cap(back)}.`}
        </p>
      ) : null}
    </article>
  );
}
