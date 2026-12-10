import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { m } from "@/i18n";
import { getReference, getTeacherBySlug, getTeacherReviews, getTeacherSlots, slotFits } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { Portrait, portraitUrl } from "@/components/ui/Portrait";
import { Badge } from "@/components/ui/Badge";
import { MethodBoard } from "@/components/teacher/MethodBoard";
import { ShareLink } from "@/components/teacher/ShareLink";
import { Reviews } from "@/components/teacher/Reviews";
import { SlotList } from "@/components/booking/SlotList";
import { LiveRefresh } from "@/components/booking/LiveRefresh";
import { levelRange } from "@/components/teacher/TeacherCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { teacherJsonLd, teacherMetadata } from "@/lib/seo";
import { unitPriceRangeLabel } from "@/lib/pricing";

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const t = await getTeacherBySlug(slug);
  if (!t) return { title: "Professeur introuvable", robots: { index: false } };
  return teacherMetadata(t, await getReference(), portraitUrl(t.portraitPath));
}

export default async function TeacherPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const teacher = await getTeacherBySlug(slug);
  if (!teacher) notFound();
  const [allSlots, reviews, ref] = await Promise.all([getTeacherSlots(teacher.id), getTeacherReviews(teacher.id), getReference()]);

  const subjects = teacher.subjectIds.map((id) => ref.subjectById.get(id)).filter((s) => s && s.isOpen) as NonNullable<ReturnType<typeof ref.subjectById.get>>[];
  const chosen = subjects.find((s) => s.slug === sp.matiere) ?? null;
  const slots = allSlots.filter((s) => slotFits(s, chosen?.id));
  const forming = slots.filter((s) => s.status === "forming");
  const region = teacher.regionId ? ref.regionById.get(teacher.regionId) : null;
  const communities = [...new Set(subjects.map((s) => s.community))];
  const firstName = teacher.displayName.split(" ")[0] ?? teacher.displayName;

  return (
    <div className="relative">
    <JsonLd data={teacherJsonLd(teacher, ref, portraitUrl(teacher.portraitPath))} />
    <div className="container-page relative pt-8 pb-28 md:pt-14 md:pb-16">
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/professeurs" className="hover:text-ink">{m.nav.teachers}</Link>
        <span aria-hidden> / </span>
        <span className="text-ink-2">{teacher.displayName}</span>
      </nav>

      {/* Une seule grille : sur mobile, présentation → créneaux → contenu ;
          sur desktop, les créneaux restent épinglés dans la colonne de droite. */}
      <div className="mt-6 grid gap-10 md:grid-cols-12 md:gap-x-8 md:gap-y-0 lg:gap-x-12">
        <div className="md:col-span-7 md:row-start-1">
          <header className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <Portrait name={teacher.displayName} path={teacher.portraitPath} alt={teacher.portraitAlt} size={128} rounded="card" priority sizes="128px" className="shadow-[var(--shadow-pop)]" />
            <div className="min-w-0">
              <h1 className="text-[2.75rem] leading-none font-bold text-ink md:text-6xl">{teacher.displayName}</h1>
              <p className="mt-3 text-lg leading-relaxed text-ink-2">{teacher.headline}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {subjects.map((s) => (
                  <Badge key={s.id} tone="brand">{s.name}</Badge>
                ))}
                <Badge tone="outline">{levelRange(teacher.levelIds, ref)}</Badge>
              </div>
              <p className="mt-3 text-sm text-muted">
                {[...new Set([teacher.city, region?.name].filter(Boolean))].join(" · ")}
                {communities.length ? ` · ${communities.map((c) => m.communities[c]?.toLowerCase()).join(" et ")}` : ""}
              </p>
              <div className="mt-5">
                <ShareLink label={m.teacher.share} copiedLabel={m.teacher.copied} />
              </div>
            </div>
          </header>

          {/* Faits vérifiables, sans indicateur inventé */}
          <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-[22px] bg-canvas p-4">
              <dt className="text-xs font-semibold text-muted">{m.teacher.experience}</dt>
              <dd className="mt-1 text-lg font-semibold text-ink tnum">{teacher.experienceYears ?? "—"} ans</dd>
            </div>
            <div className="rounded-[22px] bg-canvas p-4">
              <dt className="text-xs font-semibold text-muted">{m.teacher.reviews}</dt>
              <dd className="mt-1 text-lg font-semibold text-ink tnum">
                {teacher.reviewCount && teacher.ratingAvg !== null ? `${teacher.ratingAvg.toLocaleString("fr-BE")} / 5 (${teacher.reviewCount})` : "Aucun"}
              </dd>
            </div>
            <div className="col-span-2 rounded-[22px] bg-canvas p-4 sm:col-span-1">
              <dt className="text-xs font-semibold text-muted">Cours donnés ici</dt>
              <dd className="mt-1 text-lg font-semibold text-ink tnum">{teacher.coursesGiven}</dd>
            </div>
          </dl>
        </div>

        {/* ------------------------------------------------------- Créneaux */}
        <aside id="creneaux" aria-labelledby="dispo" className="scroll-mt-24 md:col-span-5 md:col-start-8 md:row-span-2 md:row-start-1">
          <div className="md:sticky md:top-24">
            <div className="rounded-[var(--radius-card)] bg-white/80 p-5 shadow-[var(--shadow-pop)] ring-1 ring-black/5 backdrop-blur-xl lg:p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 id="dispo" className="text-2xl font-bold text-ink">{m.teacher.slots}</h2>
                <LiveRefresh teacherIds={[teacher.id]} label="En direct" />
              </div>
              <p className="mt-1 text-sm text-muted">{m.teacher.slotsLead}</p>
              {subjects.length > 1 ? (
                <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par matière">
                  <Link
                    href={`/professeurs/${teacher.slug}#creneaux`}
                    aria-current={!chosen ? "true" : undefined}
                    className="press rounded-full bg-canvas px-3.5 py-1.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-surface-2 aria-[current=true]:bg-ink aria-[current=true]:text-white"
                  >
                    Toutes
                  </Link>
                  {subjects.map((s) => (
                    <Link
                      key={s.id}
                      href={`/professeurs/${teacher.slug}?matiere=${s.slug}#creneaux`}
                      aria-current={chosen?.id === s.id ? "true" : undefined}
                      className="press rounded-full bg-canvas px-3.5 py-1.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-surface-2 aria-[current=true]:bg-ink aria-[current=true]:text-white"
                    >
                      {s.name}
                    </Link>
                  ))}
                </div>
              ) : null}
              <div className="mt-5 max-h-none md:max-h-[60vh] md:overflow-y-auto md:pr-1">
                {slots.length ? (
                  <SlotList slots={slots} reference={ref} subjectSlug={chosen?.slug} limitDays={10} />
                ) : (
                  <div className="rounded-[22px] bg-canvas p-5">
                    <p className="font-semibold text-ink">{m.teacher.noSlots}</p>
                    <p className="mt-1 text-sm text-ink-2">{m.teacher.noSlotsLead}</p>
                  </div>
                )}
              </div>
              <p className="mt-4 border-t border-line pt-4 text-sm text-ink-2">
                1 crédit = 1 heure. Un cours de {ref.settings.courseMinutes / 60} h = {ref.settings.creditsPerCourse} crédits ({unitPriceRangeLabel(ref.settings.creditPacks, formatPrice, ref.settings.creditsPerCourse)} selon le pack), débités seulement quand le groupe de 4 est validé.
              </p>
            </div>
          </div>
        </aside>

        <div className="space-y-14 md:col-span-7 md:row-start-2 md:pt-14">
          {teacher.methodExample.length ? (
            <section aria-labelledby="methode">
              <h2 id="methode" className="text-[1.75rem] font-bold text-ink">{m.teacher.method}</h2>
              {teacher.approach ? <p className="mt-3 text-ink-2 measure">{teacher.approach}</p> : null}
              <div className="mt-6">
                <MethodBoard steps={teacher.methodExample} teacherName={firstName} />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="presentation">
            <h2 id="presentation" className="text-[1.75rem] font-bold text-ink">{m.teacher.about}</h2>
            <p className="mt-3 whitespace-pre-line text-ink-2 measure">{teacher.bio}</p>
          </section>

          <section aria-labelledby="parcours" className="grid gap-6 sm:grid-cols-2">
            <div>
              <h2 id="parcours" className="text-lg font-semibold text-ink">{m.teacher.experience}</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-2">{teacher.experience}</p>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-ink">{m.teacher.certification}</h2>
              {teacher.certificationVerified && teacher.certificationTitle ? (
                <>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-2">
                    {teacher.certificationTitle}
                    {teacher.certificationIssuer ? `, ${teacher.certificationIssuer}` : ""}
                    {teacher.certificationYear ? ` (${teacher.certificationYear})` : ""}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-success">
                    <svg aria-hidden width="14" height="14" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {m.teacher.verified}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[0.9375rem] text-ink-2">En cours de vérification par l&apos;équipe.</p>
              )}
            </div>
          </section>

          <section aria-labelledby="avis">
            <h2 id="avis" className="text-[1.75rem] font-bold text-ink">{m.teacher.reviews}</h2>
            <div className="mt-4">
              <Reviews reviews={reviews} />
            </div>
          </section>
        </div>
      </div>

      {/* Barre mobile : accès direct aux créneaux */}
      <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
        <a href="#creneaux" className="press flex h-14 items-center justify-between rounded-full bg-[linear-gradient(105deg,#5a1ecb_0%,#7a36ea_52%,#9756f6_100%)] px-6 font-semibold text-white shadow-[var(--shadow-glow)]">
          <span>{slots.length ? `Voir ses ${slots.length} créneaux` : "Ses créneaux"}</span>
          <span className="text-sm text-white/80">{forming.length ? `${forming.length} groupe${forming.length > 1 ? "s" : ""} en formation` : `${ref.settings.creditsPerCourse} crédits / cours`}</span>
        </a>
      </div>
    </div>
    </div>
  );
}
