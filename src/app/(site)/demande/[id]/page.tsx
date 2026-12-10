import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getReference, getSlot, getTeachers, slotFits } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { getCreditBalance, getFamilyChildren } from "@/lib/family";
import { capFirst, formatDateTime, formatDayLong, formatDuration, formatPrice, formatTime } from "@/lib/format";
import { Portrait } from "@/components/ui/Portrait";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { Notice } from "@/components/ui/Notice";
import { ButtonLink } from "@/components/ui/Button";
import { LiveRefresh } from "@/components/booking/LiveRefresh";
import { RequestForm } from "./RequestForm";
import { unitPriceRangeLabel } from "@/lib/pricing";

export const metadata: Metadata = { title: "Demander un créneau", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RequestPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const [slot, ref, teachers, user] = await Promise.all([getSlot(id), getReference(), getTeachers(), getCurrentUser()]);
  if (!slot) notFound();
  const teacher = teachers.find((t) => t.id === slot.teacherId);
  if (!teacher) notFound();

  const lockedSubject = slot.subjectId ? ref.subjectById.get(slot.subjectId) ?? null : null;
  const lockedLevel = slot.levelId ? ref.levelById.get(slot.levelId) ?? null : null;
  const wantedSlug = typeof sp.matiere === "string" ? sp.matiere : undefined;
  const teacherSubjects = teacher.subjectIds.map((sid) => ref.subjectById.get(sid)!).filter((s) => s && s.isOpen);
  const here = `/demande/${slot.id}${wantedSlug ? `?matiere=${wantedSlug}` : ""}`;

  const children = user ? await getFamilyChildren(user) : [];
  const balance = user ? await getCreditBalance(user) : null;

  // Élèves compatibles : année prise par le prof, même enseignement, et le groupe s'il est lancé.
  const eligible = children
    .map((c) => {
      const subjects = (lockedSubject ? [lockedSubject] : teacherSubjects).filter(
        (s) => s.stage === c.stage && s.community === c.community,
      );
      const levelOk = teacher.levelIds.includes(c.levelId) && (!lockedLevel || lockedLevel.id === c.levelId);
      return { child: c, subjects: levelOk ? subjects : [] };
    })
    .filter((e) => e.subjects.length > 0);

  const perCourse = ref.settings.creditsPerCourse;
  const price = unitPriceRangeLabel(ref.settings.creditPacks, formatPrice, perCourse);
  const free = slot.capacity - slot.accepted;

  return (
    <div className="container-page pt-8 pb-20 md:pt-14">
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/professeurs" className="hover:text-ink">Professeurs</Link>
        <span aria-hidden> / </span>
        <Link href={`/professeurs/${teacher.slug}`} className="hover:text-ink">{teacher.displayName}</Link>
        <span aria-hidden> / </span>
        <span className="text-ink">Demande</span>
      </nav>

      <div className="mt-6 grid gap-10 md:grid-cols-12">
        <section className="md:col-span-5" aria-labelledby="recap">
          <div className="rounded-[24px] bg-ink p-6 text-white md:sticky md:top-24 md:p-8">
            <div className="flex items-center gap-3">
              <Portrait name={teacher.displayName} path={teacher.portraitPath} size={48} rounded="card" />
              <div>
                <p className="font-semibold">{teacher.displayName}</p>
                <p className="text-sm text-white/70">{teacher.city}</p>
              </div>
            </div>
            <h1 id="recap" className="mt-6 text-3xl font-semibold tracking-tight tnum">
              {capFirst(formatDayLong(slot.startsAt))}
              <span className="block text-white/80">
                {formatTime(slot.startsAt)} – {formatTime(slot.endsAt)}
              </span>
            </h1>
            <p className="mt-3 text-white/80">
              {lockedSubject && lockedLevel
                ? `${lockedSubject.name} · ${lockedLevel.label}`
                : "Créneau libre : votre demande fixe la matière et l'année du groupe."}
            </p>
            <div className="mt-6 border-t border-white/15 pt-5">
              <GroupMeter accepted={slot.accepted} pending={slot.pending} capacity={slot.capacity} tone="dark" />
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-white/60">Durée</dt>
                <dd className="font-semibold tnum">{formatDuration(ref.settings.courseMinutes)}</dd>
              </div>
              <div>
                <dt className="text-white/60">Prix</dt>
                <dd className="font-semibold tnum">
                  {perCourse} crédits
                  <span className="block text-sm font-normal text-white/60">{price} selon le pack</span>
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-white/60">Validation au plus tard</dt>
                <dd className="font-semibold tnum">{formatDateTime(slot.deadlineAt)}</dd>
              </div>
            </dl>
            <p className="mt-6 text-xs text-white/60">Cours donné sur Microsoft Teams. Le lien apparaît dans l&apos;espace de l&apos;élève 15 minutes avant le début.</p>
          </div>
        </section>

        <section className="md:col-span-7" aria-labelledby="etapes">
          <div className="flex items-center justify-between gap-4">
            <h2 id="etapes" className="text-2xl font-semibold text-ink md:text-3xl">Demander ce créneau</h2>
            <LiveRefresh teacherIds={[teacher.id]} label="Groupe mis à jour en direct" />
          </div>
          <ol className="mt-5 grid gap-3 text-[0.9375rem] text-ink-2">
            <li className="flex gap-3"><Step n={1} />Votre demande réserve {perCourse} crédits sur le solde familial (1 crédit = 1 heure). Rien n&apos;est débité pour l&apos;instant.</li>
            <li className="flex gap-3"><Step n={2} />{teacher.displayName} accepte les élèves un par un{free < slot.capacity ? ` : il reste ${free} place${free > 1 ? "s" : ""}` : ""}.</li>
            <li className="flex gap-3"><Step n={3} />Au 4e élève accepté, le cours est validé : les {perCourse} crédits sont débités et vous êtes prévenu dans votre espace et par e-mail.</li>
            <li className="flex gap-3"><Step n={4} />Sans 4 élèves le {formatDateTime(slot.deadlineAt)}, le cours est annulé et les crédits vous sont rendus.</li>
          </ol>

          <div className="mt-8">
            {!slotFits(slot) ? (
              <Notice tone="warning" title="Ce créneau n'accepte plus de demandes">
                Le groupe est complet ou l&apos;échéance est passée.{" "}
                <Link href={`/professeurs/${teacher.slug}`} className="font-semibold text-brand underline underline-offset-4">Voir les autres créneaux de {teacher.displayName}</Link>
              </Notice>
            ) : !user ? (
              <div className="rounded-[var(--radius-card)] bg-surface p-6">
                <p className="font-semibold text-ink">Connectez-vous pour envoyer la demande</p>
                <p className="mt-1 text-ink-2">Le parent crée le compte famille et achète les crédits ; chaque enfant peut ensuite avoir son propre accès.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <ButtonLink href={`/connexion?next=${encodeURIComponent(here)}`}>Se connecter</ButtonLink>
                  <ButtonLink href={`/inscription?next=${encodeURIComponent(here)}`} variant="secondary">Créer un compte parent</ButtonLink>
                </div>
              </div>
            ) : user.role !== "parent" && user.role !== "student" ? (
              <Notice tone="info" title="Compte professeur ou équipe">Les demandes se font depuis un compte parent ou élève.</Notice>
            ) : eligible.length === 0 ? (
              <Notice tone="warning" title="Aucun élève ne correspond à ce cours">
                {children.length === 0
                  ? "Ajoutez d'abord votre enfant (prénom, année, enseignement) dans votre espace."
                  : lockedLevel
                    ? `Ce groupe est prévu pour la ${lockedLevel.label}${lockedSubject ? ` en ${lockedSubject.name.toLowerCase()}` : ""}.`
                    : `${teacher.displayName} prend ${teacher.levelIds.map((l) => ref.levelById.get(l)?.label).join(", ")}.`}{" "}
                {user.role === "parent" ? (
                  <Link href={`/parent/enfants?next=${encodeURIComponent(here)}`} className="font-semibold text-brand underline underline-offset-4">Gérer mes enfants</Link>
                ) : null}
              </Notice>
            ) : (
              <RequestForm
                courseId={slot.id}
                role={user.role}
                balance={balance?.available ?? 0}
                perCourse={perCourse}
                creditsHref={`/parent/credits?next=${encodeURIComponent(here)}`}
                options={eligible.map((e) => ({
                  childId: e.child.id,
                  label: `${e.child.firstName} · ${e.child.levelLabel}`,
                  subjects: e.subjects.map((s) => ({ id: s.id, label: s.community === "nl" ? `${s.name} (${s.nameFr})` : s.name, slug: s.slug })),
                }))}
                locked={Boolean(lockedSubject)}
                preferredSubjectSlug={wantedSlug}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink tnum">
      {n}
    </span>
  );
}
