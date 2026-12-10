import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { capFirst, formatDateTime, formatDayLong, formatTime } from "@/lib/format";
import { m } from "@/i18n";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { ButtonLink } from "@/components/ui/Button";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { RequestBoard, type BoardGroup } from "@/components/prof/forms";
import { getPendingRequests, getTeacherCourses, teacherStatusLabel, requestNow } from "./_data";

export const metadata: Metadata = { title: "Demandes des élèves", robots: { index: false } };

export default async function TeacherDashboard() {
  const user = await requireUser(["teacher"], "/prof");
  const db = createAdminClient();
  const [{ data: profile }, ref, pending, courses] = await Promise.all([
    db.from("teacher_profiles").select("status, review_note, display_name").eq("user_id", user.id).single(),
    getReference(),
    getPendingRequests(user.id),
    getTeacherCourses(user.id),
  ]);

  if (profile?.status !== "approved") {
    return (
      <div className="grid gap-8">
        <PageHeader title={`Bonjour ${user.firstName}`} lead="Votre espace professeur s'ouvre dès que votre fiche est vérifiée." />
        <Notice tone={profile?.status === "changes_requested" || profile?.status === "suspended" ? "warning" : "info"} title={teacherStatusLabel[profile?.status ?? "draft"]}>
          <span className="flex flex-col gap-3">
            {profile?.status === "in_review"
              ? "L'équipe vérifie votre certification et votre expérience. Vous recevrez un e-mail dès que votre fiche sera publiée ; vos créneaux seront alors proposés aux familles."
              : profile?.status === "changes_requested"
                ? `L'équipe demande des compléments${profile.review_note ? ` : ${profile.review_note}` : "."}`
                : profile?.status === "suspended"
                  ? "Votre fiche est suspendue. Contactez l'équipe pour en savoir plus."
                  : "Complétez votre fiche (matières, années, région, présentation) puis envoyez-la pour vérification."}
            <ButtonLink href="/prof/profil" size="sm" className="self-start">
              {profile?.status === "in_review" ? "Voir ma candidature" : "Compléter ma fiche"}
            </ButtonLink>
          </span>
        </Notice>
        <Panel title="En attendant">
          <p className="text-[0.9375rem] text-ink-2">
            Vous pouvez déjà renseigner vos <Link href="/prof/disponibilites" className="font-semibold text-brand underline-offset-4 hover:underline">disponibilités</Link> : les créneaux seront publiés automatiquement à la validation de la fiche.
          </p>
        </Panel>
      </div>
    );
  }

  // Regrouper les demandes par cours.
  const byCourse = new Map(courses.upcoming.map((c) => [c.id, c]));
  const groups: BoardGroup[] = [];
  for (const r of pending) {
    const c = byCourse.get(r.courseId);
    if (!c) continue;
    let g = groups.find((x) => x.courseId === c.id);
    if (!g) {
      const subject = c.subjectId ? ref.subjectById.get(c.subjectId) : null;
      const level = c.levelId ? ref.levelById.get(c.levelId) : null;
      g = {
        courseId: c.id,
        when: capFirst(formatDayLong(c.startsAt)),
        time: `${formatTime(c.startsAt)}–${formatTime(c.endsAt)}`,
        label: subject && level ? `${subject.name} · ${level.label} · ${m.communitiesShort[subject.community]}` : "Groupe à composer",
        deadline: formatDateTime(c.deadlineAt),
        accepted: c.accepted,
        pending: c.pending,
        capacity: c.capacity,
        requests: [],
      };
      groups.push(g);
    }
    const level = ref.levelById.get(r.levelId);
    g.requests.push({
      id: r.id,
      firstName: r.childFirstName,
      detail: [level?.label, m.communities[r.community]].filter(Boolean).join(" · "),
      note: r.note,
      requestedAt: `le ${formatDateTime(r.createdAt)}`,
    });
  }
  groups.sort((a, b) => b.accepted - a.accepted || byCourse.get(a.courseId)!.startsAt.localeCompare(byCourse.get(b.courseId)!.startsAt));

  const now = requestNow();
  const missingLink = courses.upcoming.filter((c) => c.status === "confirmed" && !c.teamsUrl);
  const forming = courses.upcoming.filter((c) => c.status === "forming" && c.pending === 0);
  const nextConfirmed = courses.upcoming.filter((c) => c.status === "confirmed" && new Date(c.endsAt).getTime() > now).slice(0, 3);

  return (
    <div className="grid gap-10">
      <PageHeader
        title="Demandes des élèves"
        lead="Acceptez les élèves un par un. Le cours est validé au 4e élève accepté : les crédits sont alors débités et les familles prévenues."
        actions={
          <ButtonLink href="/prof/disponibilites" variant="secondary" size="sm">
            Mes disponibilités
          </ButtonLink>
        }
      />

      {missingLink.length ? (
        <Notice tone="warning" title={`${missingLink.length} cours validé${missingLink.length > 1 ? "s" : ""} sans lien Teams`}>
          <ul className="mt-1 grid gap-1">
            {missingLink.map((c) => {
              const s = c.subjectId ? ref.subjectById.get(c.subjectId) : null;
              return (
                <li key={c.id}>
                  <Link href={`/prof/cours/${c.id}#teams`} className="font-semibold text-brand underline-offset-4 hover:underline">
                    {capFirst(formatDayLong(c.startsAt))} à {formatTime(c.startsAt)}
                    {s ? ` · ${s.name}` : ""} — ajouter le lien
                  </Link>
                </li>
              );
            })}
          </ul>
        </Notice>
      ) : null}

      <section aria-labelledby="attente">
        <h2 id="attente" className="sr-only">
          Demandes en attente
        </h2>
        {groups.length ? (
          <RequestBoard groups={groups} />
        ) : (
          <EmptyState title="Aucune demande en attente">
            Les demandes des élèves apparaissent ici en temps réel. Vérifiez que vos <Link href="/prof/disponibilites" className="font-semibold text-brand">disponibilités</Link> couvrent les semaines à venir.
          </EmptyState>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Prochains cours validés" action={<Link href="/prof/cours" className="hit text-sm font-semibold text-brand hover:underline">Tous mes cours</Link>}>
          {nextConfirmed.length ? (
            <ul className="divide-y divide-line">
              {nextConfirmed.map((c) => {
                const s = c.subjectId ? ref.subjectById.get(c.subjectId) : null;
                const l = c.levelId ? ref.levelById.get(c.levelId) : null;
                return (
                  <li key={c.id}>
                    <Link href={`/prof/cours/${c.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                      <span>
                        <span className="block font-semibold text-ink tnum">
                          {capFirst(formatDayLong(c.startsAt))} · {formatTime(c.startsAt)}
                        </span>
                        <span className="text-sm text-ink-2">{[s?.name, l?.label].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className={c.teamsUrl ? "text-xs font-semibold text-success" : "text-xs font-semibold text-warning"}>{c.teamsUrl ? "Lien Teams prêt" : "Lien Teams manquant"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">Aucun cours validé pour l&apos;instant.</p>
          )}
        </Panel>
        <Panel title="Groupes en formation sans demande en attente">
          {forming.length ? (
            <ul className="divide-y divide-line">
              {forming.slice(0, 5).map((c) => {
                const s = c.subjectId ? ref.subjectById.get(c.subjectId) : null;
                const l = c.levelId ? ref.levelById.get(c.levelId) : null;
                return (
                  <li key={c.id}>
                    <Link href={`/prof/cours/${c.id}`} className="flex items-center justify-between gap-3 py-3">
                      <span>
                        <span className="block font-semibold text-ink tnum">
                          {capFirst(formatDayLong(c.startsAt))} · {formatTime(c.startsAt)}
                        </span>
                        <span className="text-sm text-ink-2">{[s?.name, l?.label].filter(Boolean).join(" · ")}</span>
                      </span>
                      <GroupMeter accepted={c.accepted} capacity={c.capacity} showLabel={false} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">Aucun.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
