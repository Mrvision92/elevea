import Link from "next/link";
import type { PublicTeacher, Reference, Slot } from "@/lib/catalog";
import { Portrait } from "@/components/ui/Portrait";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { capFirst, formatDayShort, formatTime } from "@/lib/format";

export function levelRange(ids: string[], ref: Reference): string {
  const levels = ids.map((id) => ref.levelById.get(id)).filter(Boolean).sort((a, b) => ref.levels.indexOf(a!) - ref.levels.indexOf(b!));
  if (!levels.length) return "";
  if (levels.length === 1) return levels[0]!.label;
  return `${levels[0]!.label} → ${levels[levels.length - 1]!.label}`;
}

export function subjectNames(ids: string[], ref: Reference): string {
  return ids
    .map((id) => ref.subjectById.get(id))
    .filter(Boolean)
    .map((s) => s!.name)
    .join(", ");
}

/** Carte de comparaison : qui, quoi, pour qui, et les prochains créneaux. */
export function TeacherCard({
  teacher,
  reference,
  slots = [],
  subjectSlug,
  headingLevel = 3,
}: {
  teacher: PublicTeacher;
  reference: Reference;
  slots?: Slot[];
  subjectSlug?: string;
  headingLevel?: 2 | 3;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const region = teacher.regionId ? reference.regionById.get(teacher.regionId) : null;
  const href = `/professeurs/${teacher.slug}${subjectSlug ? `?matiere=${subjectSlug}` : ""}`;
  // Les groupes déjà lancés d'abord : ce sont eux qui atteignent 4 élèves.
  const shown = [...slots].sort((a, b) => b.accepted - a.accepted || a.startsAt.localeCompare(b.startsAt)).slice(0, 3);
  return (
    <article className="lift relative flex h-full flex-col rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-black/[0.04] md:p-6">
      <div className="flex items-start gap-4">
        <Portrait name={teacher.displayName} path={teacher.portraitPath} alt={teacher.portraitAlt} size={64} rounded="card" sizes="64px" />
        <div className="min-w-0">
          <H className="font-display text-xl font-semibold tracking-[-0.02em] text-ink">
            <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {teacher.displayName}
            </Link>
          </H>
          <p className="text-sm text-muted">
            {[...new Set([teacher.city, region?.name].filter(Boolean))].join(" · ")}
          </p>
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-ink-2">
            {teacher.certificationVerified ? (
              <span className="inline-flex items-center gap-1 text-success">
                <svg aria-hidden width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Certification vérifiée
              </span>
            ) : null}
            {teacher.experienceYears !== null ? <span>{teacher.experienceYears} ans d&apos;expérience</span> : null}
            {teacher.reviewCount > 0 && teacher.ratingAvg !== null ? (
              <span className="tnum">
                {teacher.ratingAvg.toLocaleString("fr-BE")} / 5 · {teacher.reviewCount} avis
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-2">{teacher.headline}</p>
      <p className="mt-2 text-sm text-muted">
        {subjectNames(teacher.subjectIds, reference)} · {levelRange(teacher.levelIds, reference)}
      </p>
      <div className="mt-auto pt-5">
        {shown.length ? (
          <ul className="relative z-10 grid gap-1.5" aria-label="Prochains créneaux">
            {shown.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/demande/${s.id}${subjectSlug && !s.subjectId ? `?matiere=${subjectSlug}` : ""}`}
                  className="press flex items-center justify-between gap-3 rounded-[16px] bg-canvas px-3 py-2.5 text-sm transition-colors hover:bg-brand-soft"
                >
                  <span className="font-semibold text-ink tnum">
                    {capFirst(formatDayShort(s.startsAt))} · {formatTime(s.startsAt)}
                  </span>
                  <span className="flex items-center gap-2">
                    <GroupMeter accepted={s.accepted} pending={s.pending} capacity={s.capacity} showLabel={false} size={22} />
                    <span aria-hidden className="text-brand">→</span>
                  </span>
                </Link>
              </li>
            ))}
            {slots.length > shown.length ? (
              <li className="px-3 pt-1 text-xs text-muted">+ {slots.length - shown.length} autres créneaux sur sa fiche</li>
            ) : null}
          </ul>
        ) : (
          <p className="rounded-[16px] bg-canvas px-3 py-2.5 text-sm text-muted">Pas de créneau libre pour ces critères.</p>
        )}
      </div>
    </article>
  );
}
