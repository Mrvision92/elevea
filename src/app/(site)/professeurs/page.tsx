import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { m } from "@/i18n";
import { getReference, readSearchFilters, searchTeachers, type SearchFilters } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { getFamilyChildren } from "@/lib/family";
import { AutoSubmit } from "@/components/booking/AutoSubmit";
import { LiveRefresh } from "@/components/booking/LiveRefresh";
import { Select } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { TeacherCard } from "@/components/teacher/TeacherCard";

export const metadata: Metadata = pageMetadata({
  title: "Professeurs certifiés et créneaux en groupe de 4",
  description:
    "Choisissez un professeur certifié et un créneau : cours de 120 min sur Teams en groupe de 4, de la 1re primaire à la 6e secondaire, en français ou en néerlandais.",
  path: "/professeurs",
});

type SP = Promise<Record<string, string | string[] | undefined>>;

function hrefWith(filters: SearchFilters, patch: Partial<SearchFilters>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, ...patch })) if (v) p.set(k, v);
  const q = p.toString();
  return q ? `/professeurs?${q}` : "/professeurs";
}

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const filters = readSearchFilters(raw);
  const [ref, user] = await Promise.all([getReference(), getCurrentUser()]);
  const children = user && (user.role === "parent" || user.role === "student") ? await getFamilyChildren(user) : [];

  // Un élève connecté arrive avec ses propres critères.
  if (!Object.keys(filters).length && user?.role === "student" && children[0]) {
    const c = children[0];
    filters.cote = c.community;
    filters.niveau = c.levelSlug;
    if (c.regionSlug) filters.region = c.regionSlug;
  }

  const level = ref.levels.find((l) => l.slug === filters.niveau);
  const community = filters.cote === "nl" ? "nl" : filters.cote === "fr" ? "fr" : null;
  const subjectOptions = ref.subjects.filter(
    (s) => s.isOpen && (!community || s.community === community) && (!level || s.stage === level.stage),
  );
  if (filters.matiere && !subjectOptions.some((s) => s.slug === filters.matiere)) delete filters.matiere;

  const { results, unavailable, subject, region } = await searchTeachers(filters);
  const active = Object.entries(filters).filter(([, v]) => v) as [keyof SearchFilters, string][];
  const labelFor = (k: keyof SearchFilters, v: string) =>
    k === "cote" ? m.communitiesShort[v] : k === "niveau" ? level?.label : k === "matiere" ? subject?.name : k === "region" ? region?.name : m.weekdays[Number(v)];

  return (
    <div className="container-page pt-10 pb-16 md:pt-14">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <h1 className="text-[2.5rem] leading-[1.05] font-bold text-ink md:text-6xl">{m.search.title}</h1>
          <p className="mt-4 text-lg text-ink-2">{m.search.lead}</p>
        </div>
        <LiveRefresh teacherIds="all" label={m.search.live} />
      </div>

      {children.length > 0 && user?.role === "parent" ? (
        <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Chercher pour :</span>
          {children.map((c) => (
            <Link
              key={c.id}
              href={hrefWith({}, { cote: c.community, niveau: c.levelSlug, region: c.regionSlug ?? undefined })}
              className="press rounded-full bg-canvas px-3.5 py-1.5 font-semibold text-ink transition-colors hover:bg-surface-2"
            >
              {c.firstName} · {c.levelLabel}
            </Link>
          ))}
        </div>
      ) : null}

      <form action="/professeurs" method="get" className="mt-6 rounded-[var(--radius-card)] bg-white p-4 shadow-[var(--shadow-pop)] ring-1 ring-black/5 md:p-6" aria-label="Critères de recherche">
        <AutoSubmit />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Select id="f-cote" name="cote" label={m.search.community} defaultValue={filters.cote ?? ""}>
            <option value="">{m.search.allMasc}</option>
            <option value="fr">{m.communitiesShort.fr}</option>
            <option value="nl">{m.communitiesShort.nl}</option>
          </Select>
          <Select id="f-niveau" name="niveau" label={m.search.level} defaultValue={filters.niveau ?? ""}>
            <option value="">{m.search.all}</option>
            {(["primaire", "secondaire"] as const).map((stage) => (
              <optgroup key={stage} label={m.stages[stage]}>
                {ref.levels.filter((l) => l.stage === stage).map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {community === "nl" ? `${l.labelNl} (${l.label})` : l.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <Select id="f-matiere" name="matiere" label={m.search.subject} defaultValue={filters.matiere ?? ""} className="col-span-2 md:col-span-1">
            <option value="">{m.search.all}</option>
            {(["fr", "nl"] as const)
              .filter((c) => !community || c === community)
              .flatMap((c) =>
                (["secondaire", "primaire"] as const)
                  .filter((st) => !level || st === level.stage)
                  .map((st) => {
                    const list = subjectOptions.filter((s) => s.community === c && s.stage === st);
                    if (!list.length) return null;
                    return (
                      <optgroup key={`${c}-${st}`} label={`${m.communitiesShort[c]} · ${m.stages[st]}`}>
                        {list.map((s) => (
                          <option key={s.slug} value={s.slug}>
                            {c === "nl" ? `${s.name} (${s.nameFr})` : s.name}
                          </option>
                        ))}
                      </optgroup>
                    );
                  }),
              )}
          </Select>
          <Select id="f-region" name="region" label={m.search.region} defaultValue={filters.region ?? ""}>
            <option value="">{m.search.all}</option>
            {ref.regions.map((r) => (
              <option key={r.slug} value={r.slug}>{r.name}</option>
            ))}
          </Select>
          <Select id="f-jour" name="jour" label={m.search.day} defaultValue={filters.jour ?? ""}>
            <option value="">{m.search.allMasc}</option>
            {m.weekdays.slice(1).map((d, i) => (
              <option key={d} value={String(i + 1)}>{d}</option>
            ))}
          </Select>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink" aria-live="polite">{m.search.results(results.length)}</p>
          <div className="flex items-center gap-2">
            {active.length ? (
              <Link href="/professeurs" className={buttonClass("ghost", "sm")}>{m.search.reset}</Link>
            ) : null}
            <button type="submit" className={buttonClass("primary", "sm", "[form[data-autosubmit=true]_&]:sr-only")}>{m.search.apply}</button>
          </div>
        </div>
      </form>

      {results.length ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
          {results.map((r) => (
            <TeacherCard key={r.teacher.id} teacher={r.teacher} reference={ref} slots={r.slots} subjectSlug={subject?.slug} headingLevel={2} />
          ))}
        </div>
      ) : (
        <section aria-labelledby="vide" className="mt-8 rounded-[var(--radius-card)] bg-canvas px-6 py-12 text-center">
          <h2 id="vide" className="text-2xl font-bold text-ink">{m.search.emptyTitle}</h2>
          <p className="mx-auto mt-2 max-w-md text-ink-2">{m.search.emptyLead}</p>
          {active.length ? (
            <ul className="mt-6 flex flex-wrap justify-center gap-2">
              {active.map(([k, v]) => (
                <li key={k}>
                  <Link href={hrefWith(filters, { [k]: undefined })} className="press inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-ink shadow-[0_1px_2px_rgb(29_29_31/0.06)] ring-1 ring-black/5 hover:ring-brand/40">
                    {m.search.widen} « {labelFor(k, v)} »
                    <span aria-hidden>×</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <Link href="/orientation" className={buttonClass("primary", "md", "mt-8")}>{m.home.orientationCta}</Link>
        </section>
      )}

      {unavailable.length ? (
        <section aria-labelledby="complets" className="mt-14">
          <h2 id="complets" className="text-lg font-semibold text-ink">Correspondent aussi, sans créneau libre pour l&apos;instant</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {unavailable.map((t) => (
              <li key={t.id}>
                <Link href={`/professeurs/${t.slug}`} className="inline-flex rounded-full bg-surface px-3.5 py-1.5 text-sm font-medium text-ink-2 hover:text-ink">
                  {t.displayName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
