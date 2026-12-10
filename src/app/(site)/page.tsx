import Link from "next/link";
import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { m } from "@/i18n";
import { formingGroups, getReference, getTeachers, nextSlotByTeacher } from "@/lib/catalog";
import { capFirst, formatDayShort, formatPrice, formatTime } from "@/lib/format";
import type { CSSProperties } from "react";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { Clover } from "@/components/ui/Clover";
import { DemoLessonTrigger } from "@/components/home/DemoLesson";
import { HeroDoodles } from "@/components/home/HeroDoodles";
import { HowItWorks, type HowStep } from "@/components/home/HowItWorks";
import { Reveal } from "@/components/motion/Reveal";
import { PackFace } from "@/components/pricing/PackFace";
import { ReportExample } from "@/components/home/ReportExample";
import { TeacherCard } from "@/components/teacher/TeacherCard";

export const metadata: Metadata = pageMetadata({
  title: { absolute: `${brand.name} — soutien scolaire en ligne en groupe de 4, en Belgique` },
  description:
    "Un professeur certifié, quatre élèves, deux heures sur Teams : soutien scolaire en ligne de la 1re primaire à la 6e secondaire, en français ou en néerlandais.",
  path: "/",
  shareTitle: "Soutien scolaire en ligne : un prof, quatre élèves, deux heures",
});

const faq = [
  {
    q: "Comment fonctionnent les crédits ?",
    a: "Un crédit = une heure de cours. Un cours dure deux heures et utilise donc 2 crédits. L'heure coûte 15 € à l'unité, 13,50 € dans le pack de 10 crédits et 12 € dans le pack de 20. Le parent paie par Visa, Bancontact ou PayPal. Quand l'élève demande un créneau, 2 crédits sont réservés ; ils ne sont débités que si le cours est validé avec ses quatre élèves. Sinon, ils redeviennent disponibles.",
  },
  {
    q: "Pourquoi exactement quatre élèves ?",
    a: "À quatre, chacun passe au tableau pendant le cours et le professeur peut corriger l'erreur de chacun. Les quatre élèves ont la même année, la même matière et le même enseignement (francophone ou néerlandophone).",
  },
  {
    q: "Que se passe-t-il si le groupe n'est pas complet ?",
    a: "Chaque créneau a une échéance, 24 heures avant le cours. Si le professeur n'a pas accepté 4 élèves à ce moment-là, le cours est annulé, les familles sont prévenues et les crédits réservés redeviennent disponibles.",
  },
  {
    q: "Où se passe le cours ?",
    a: "Sur Microsoft Teams. Le professeur colle le lien de la réunion dans son espace ; il n'est montré qu'aux quatre élèves confirmés, 15 minutes avant le début. Pendant le cours, un tableau partagé et les documents PDF restent disponibles dans la salle de cours du site.",
  },
  {
    q: "Qui sont les professeurs ?",
    a: "Des enseignants qui fournissent une certification pédagogique valable et décrivent leur expérience. L'équipe vérifie les pièces avant de publier une fiche. Les avis ne peuvent être laissés que par des élèves ou des parents qui ont suivi un cours validé.",
  },
  {
    q: "Mon enfant peut-il réserver seul ?",
    a: "Oui. Le parent crée le compte famille, ajoute ses enfants et leur envoie un lien d'accès. L'élève cherche un professeur et demande un créneau avec le solde familial ; il ne voit jamais les paiements.",
  },
  {
    q: "Peut-on offrir des cours ?",
    a: "Oui, avec une carte cadeau de 6, 12 ou 18 crédits (3, 6 ou 9 cours de 2 h), valable 2 ans. La famille qui la reçoit l'ajoute à son compte avec son code. Et chaque élève reçoit 1 crédit le jour de son anniversaire, dès qu'il a suivi un premier cours.",
  },
  {
    q: "Comment fonctionne le parrainage ?",
    a: "Chaque parent a un lien et un code de parrainage dans son espace. Quand une famille s'inscrit avec lui et achète un pack d'au moins 10 crédits, le parrain reçoit 1 crédit offert.",
  },
];

/** Retard d'apparition au chargement, en millisecondes. */
const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function SectionHead({ id, title, lead, center }: { id: string; title: string; lead?: string; center?: boolean }) {
  return (
    <Reveal className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <h2 id={id} className="text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-ink md:text-[2.875rem]">
        {title}
      </h2>
      {lead ? <p className={`mt-4 text-lg leading-relaxed text-pretty text-ink-2 md:mt-5 md:text-xl ${center ? "mx-auto max-w-2xl" : "max-w-2xl"}`}>{lead}</p> : null}
    </Reveal>
  );
}

export default async function HomePage() {
  const [groups, teachers, nextSlots, ref] = await Promise.all([formingGroups(4), getTeachers(), nextSlotByTeacher(), getReference()]);
  const shownTeachers = teachers.filter((t) => nextSlots.has(t.id)).slice(0, 3);
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  // Le groupe le plus proche d'être validé, puis le plus tôt.
  const next = [...groups].sort((a, b) => b.accepted - a.accepted || a.startsAt.localeCompare(b.startsAt))[0];
  const { creditPriceCents: base, creditPacks: packs, creditsPerCourse: perCourse } = ref.settings;
  const cheapest = packs.reduce((a, b) => (b.unitPriceCents < a.unitPriceCents ? b : a), packs[0]!);

  const steps: HowStep[] = [
    {
      title: "Le parent achète des crédits",
      body: `1 crédit = 1 heure : ${formatPrice(base)} l'heure, ${formatPrice(cheapest.unitPriceCents)} en pack de ${cheapest.credits}. Il ajoute ses enfants et leur crée un accès.`,
      state: "1 place prise sur 4",
    },
    {
      title: "L'élève choisit un prof et un horaire",
      body: `Matière, année, région : seuls les profs qui ont un créneau libre s'affichent. La demande réserve ${perCourse} crédits, rien n'est encore débité.`,
      state: "2 places prises sur 4",
    },
    {
      title: "Le prof accepte quatre élèves",
      body: "Chaque élève accepté prend une place. Au quatrième, le cours est validé, les crédits débités, et chacun est prévenu.",
      state: "3 places prises sur 4",
    },
    {
      title: "Deux heures sur Teams",
      body: "Le lien s'affiche 15 minutes avant. Tableau partagé et documents dans la salle de cours, compte rendu ensuite.",
      state: "Cours validé",
    },
  ];

  return (
    <>
      {/* ------------------------------------------------------------ Accroche */}
      <section aria-labelledby="accroche" className="relative isolate overflow-hidden">
        <HeroDoodles />
        <div className="container-page flex flex-col items-center pt-12 pb-16 text-center md:pt-16 md:pb-24">
          <div className="flex flex-col items-center">
            <Clover fluid size={128} animate delay={200} step={170} label="Un groupe de quatre élèves, complet" className="size-24 md:size-28" />
            <span
              className="rise relative -mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[0.8125rem] font-semibold whitespace-nowrap text-ink shadow-[var(--shadow-soft)] ring-1 ring-black/[0.06]"
              style={d(1250)}
            >
              <span aria-hidden className="inline-flex size-4 items-center justify-center rounded-full bg-success text-white">
                <svg width="9" height="9" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              4/4 · cours validé
            </span>
          </div>

          <h1 id="accroche" className="rise mt-8 text-[0.9375rem] font-semibold text-brand md:text-base" style={d(100)}>
            Soutien scolaire en ligne en Belgique
          </h1>
          {/* Taille liée à la largeur d'écran : la plus longue ligne vaut ~11 fois la taille de police,
              le titre tient donc toujours sur deux lignes, de 320 px à l'écran de bureau. */}
          <p className="mt-3 font-display text-[length:min(2.75rem,calc((100vw_-_2rem)/11.8))] leading-[1.06] font-bold tracking-[-0.035em] whitespace-nowrap text-ink md:text-[length:clamp(3rem,4.5vw,4.25rem)]">
            {m.home.titleLines.map((line, i) => (
              <span key={line} className="rise block" style={d(180 + i * 110)}>
                {line}
              </span>
            ))}
          </p>
          <p className="rise mt-5 text-[1.0625rem] leading-relaxed text-balance text-ink-2 md:mt-6 md:text-xl" style={d(420)}>
            {m.home.leadLines.map((line, i) => (
              <span key={line} className="sm:block">
                {i > 0 ? " " : null}
                {line}
              </span>
            ))}
          </p>
          <div className="rise mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row" style={d(520)}>
            <ButtonLink href="/professeurs" size="lg" className="w-full sm:w-auto">
              {m.home.primaryCta}
            </ButtonLink>
            <DemoLessonTrigger className={buttonClass("secondary", "lg", "w-full sm:w-auto")} />
          </div>

          {next && teacherById.get(next.teacherId) && next.subjectId && next.levelId ? (
            <Link
              href={`/demande/${next.id}`}
              className="rise lift mt-12 flex w-full max-w-md items-center gap-4 rounded-[22px] bg-white px-4 py-3.5 text-left shadow-[var(--shadow-soft)] ring-1 ring-black/[0.06]"
              style={d(640)}
            >
              <Clover size={40} accepted={next.accepted} pending={next.pending} />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.8125rem] font-medium text-muted">
                  Groupe en formation · {next.capacity - next.accepted > 1 ? `${next.capacity - next.accepted} places` : "1 place"}
                </span>
                <span className="block truncate font-semibold text-ink">
                  {ref.subjectById.get(next.subjectId)?.name} · {ref.levelById.get(next.levelId)?.label}
                </span>
                <span className="block truncate text-sm text-ink-2 tnum">
                  {capFirst(formatDayShort(next.startsAt))} · {formatTime(next.startsAt)} · avec {teacherById.get(next.teacherId)!.displayName}
                </span>
              </span>
              <span aria-hidden className="text-xl text-brand">→</span>
            </Link>
          ) : null}
        </div>
      </section>

      {/* ---------------------------------------------------- Recherche rapide */}
      <section aria-labelledby="recherche" className="bg-canvas">
        <div className="container-page py-14 md:py-20">
          <Reveal>
            <form action="/professeurs" method="get" className="rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-soft)] md:p-8">
              <h2 id="recherche" className="text-2xl font-bold text-ink md:text-3xl">Qui est disponible pour votre enfant ?</h2>
              <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-[repeat(4,minmax(0,1fr))_auto] md:items-end">
                <Select id="h-cote" name="cote" label={m.search.community} defaultValue="fr">
                  <option value="fr">{m.communitiesShort.fr}</option>
                  <option value="nl">{m.communitiesShort.nl}</option>
                </Select>
                <Select id="h-niveau" name="niveau" label={m.search.level} defaultValue="">
                  <option value="">{m.search.all}</option>
                  {(["primaire", "secondaire"] as const).map((st) => (
                    <optgroup key={st} label={m.stages[st]}>
                      {ref.levels.filter((l) => l.stage === st).map((l) => (
                        <option key={l.slug} value={l.slug}>{l.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
                <Select
                  id="h-matiere"
                  name="matiere"
                  label={m.search.subject}
                  defaultValue=""
                  className="col-span-2 md:col-span-1"
                  linkedTo={{ name: "cote", initial: "fr", groups: { fr: m.communitiesShort.fr, nl: m.communitiesShort.nl } }}
                >
                  <option value="">{m.search.all}</option>
                  {(["fr", "nl"] as const).map((c) => (
                    <optgroup key={c} label={m.communitiesShort[c]}>
                      {ref.subjects.filter((s) => s.community === c && s.isOpen).map((s) => (
                        <option key={s.slug} value={s.slug}>
                          {s.name} · {m.stages[s.stage]?.toLowerCase()}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
                <Select id="h-region" name="region" label={m.search.region} defaultValue="" className="col-span-2 md:col-span-1">
                  <option value="">{m.search.all}</option>
                  {ref.regions.map((r) => (
                    <option key={r.slug} value={r.slug}>{r.name}</option>
                  ))}
                </Select>
                <button type="submit" className={buttonClass("primary", "md", "col-span-2 h-12 md:col-span-1")}>{m.search.apply}</button>
              </div>
            </form>
          </Reveal>
        </div>
      </section>

      {/* -------------------------------------------------- Comment ça marche */}
      <section aria-labelledby="comment">
        <div className="container-page py-20 md:py-32">
          <SectionHead id="comment" title="Quatre élèves, un cours validé." lead="Chaque élève accepté par le professeur remplit une place du groupe. À la quatrième, le cours a lieu." />
          <div className="mt-10 md:mt-6">
            <HowItWorks steps={steps} />
          </div>
        </div>
      </section>

      {/* ----------------------------------------------- Groupes en formation */}
      <section aria-labelledby="groupes" className="bg-canvas">
        <div className="container-page grid gap-10 py-20 md:grid-cols-12 md:gap-8 md:py-32">
          <div className="md:col-span-5">
            <SectionHead id="groupes" title={m.home.formingTitle} lead={m.home.formingLead} />
            <Reveal delay={120}>
              <Link href="/professeurs" className="hit mt-8 inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline">
                Tous les créneaux <span aria-hidden>→</span>
              </Link>
            </Reveal>
          </div>
          <div className="md:col-span-7">
            {groups.length ? (
              <ul className="grid gap-3">
                {groups.map((g, i) => {
                  const t = teacherById.get(g.teacherId);
                  const subject = g.subjectId ? ref.subjectById.get(g.subjectId) : null;
                  const level = g.levelId ? ref.levelById.get(g.levelId) : null;
                  if (!t || !subject || !level) return null;
                  const left = g.capacity - g.accepted;
                  return (
                    <Reveal as="li" key={g.id} delay={i * 80}>
                      <Link href={`/demande/${g.id}`} className="lift flex items-center gap-4 rounded-[24px] bg-white p-4 shadow-[0_1px_2px_rgb(19_15_24/0.04)] md:px-5">
                        <Clover size={44} accepted={g.accepted} pending={g.pending} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink">{subject.name} · {level.label}</span>
                          <span className="block text-sm text-ink-2 tnum">
                            {capFirst(formatDayShort(g.startsAt))} · {formatTime(g.startsAt)}–{formatTime(g.endsAt)} · {t.displayName}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-canvas px-3 py-1 text-sm font-semibold text-ink tnum">
                          {left > 1 ? `${left} places` : "1 place"}
                        </span>
                      </Link>
                    </Reveal>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-[24px] bg-white p-6 text-ink-2">{m.home.noForming}</p>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- Professeurs */}
      {shownTeachers.length ? (
        <section aria-labelledby="profs">
          <div className="container-page py-20 md:py-32">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <SectionHead id="profs" title={m.home.teachersTitle} lead={m.home.teachersLead} />
              <Reveal delay={120} className="shrink-0">
                <Link href="/professeurs" className="hit inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline">
                  {m.nav.search} <span aria-hidden>→</span>
                </Link>
              </Reveal>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-3 md:gap-5">
              {shownTeachers.map((t, i) => (
                <Reveal key={t.id} delay={i * 90}>
                  <TeacherCard teacher={t} reference={ref} slots={nextSlots.get(t.id) ? [nextSlots.get(t.id)!] : []} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ------------------------------------------------------------ Crédits */}
      <section id="credits" aria-labelledby="credits-titre" className="scroll-mt-20 bg-canvas">
        <div className="container-page py-20 md:py-32">
          <SectionHead
            id="credits-titre"
            title="Un crédit, une heure de cours."
            lead={`Un cours de deux heures = ${perCourse} crédits, débités seulement si le cours a lieu à quatre. Sinon, ils vous sont rendus.`}
          />
          <ul className="mt-12 grid items-stretch gap-4 lg:grid-cols-3 lg:gap-5">
            {packs.map((p, i) => {
              const top = packs.length > 1 && p.credits === cheapest.credits;
              return (
                <Reveal as="li" key={p.credits} delay={i * 90}>
                  <Link
                    href={`/parent/credits?pack=${p.credits}`}
                    aria-label={`Choisir le pack de ${p.credits} crédits`}
                    className={
                      top
                        ? "lift group flex h-full flex-col rounded-[var(--radius-card)] bg-[linear-gradient(150deg,#5a1ecb_0%,#7a36ea_55%,#9756f6_100%)] p-6 text-white shadow-[0_30px_60px_-24px_rgb(90_30_203/0.55)] md:p-8"
                        : "lift group flex h-full flex-col rounded-[var(--radius-card)] bg-white p-6 text-ink shadow-[var(--shadow-soft)] md:p-8"
                    }
                  >
                    <PackFace
                      pack={p}
                      basePriceCents={base}
                      perCourse={perCourse}
                      best={top}
                      inverse={top}
                      footer={
                        <span
                          className={buttonClass(
                            top ? "secondary" : "primary",
                            "md",
                            top ? "w-full text-brand-ink ring-0 group-hover:shadow-[0_10px_24px_-10px_rgb(30_8_80/0.6)]" : "w-full",
                          )}
                        >
                          Choisir ce pack
                          <span aria-hidden className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-1">→</span>
                        </span>
                      }
                    />
                  </Link>
                </Reveal>
              );
            })}
          </ul>
          <Reveal delay={150}>
            <p className="mt-8 flex flex-col gap-2 text-sm text-muted sm:flex-row sm:flex-wrap sm:gap-x-6">
              <span>Visa, Mastercard, Bancontact ou PayPal · paiement sécurisé par Stripe</span>
              <Link href="/carte-cadeau" className="font-semibold text-brand hover:underline">Offrir des heures de cours : la carte cadeau →</Link>
            </p>
          </Reveal>
        </div>
      </section>

      {/* -------------------------------------------------------- Compte rendu */}
      <section aria-labelledby="bilan">
        <div className="container-page grid items-center gap-12 py-20 md:grid-cols-12 md:gap-8 md:py-32">
          <div className="md:col-span-5">
            <SectionHead id="bilan" title={m.home.reportTitle} lead={m.home.reportLead} />
          </div>
          <Reveal delay={120} className="md:col-span-6 md:col-start-7">
            <ReportExample />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ Matières */}
      <section aria-labelledby="matieres" className="bg-canvas">
        <div className="container-page py-20 md:py-32">
          <SectionHead id="matieres" title="De la 1re primaire à la 6e secondaire." lead="En français ou en néerlandais, selon l'enseignement de votre enfant." />
          <div className="mt-12 grid gap-4 md:grid-cols-2 md:gap-5">
            {(["fr", "nl"] as const).map((c, i) => (
              <Reveal key={c} delay={i * 90} className="rounded-[var(--radius-card)] bg-white p-6 md:p-8">
                <h3 className="font-display text-xl font-semibold text-ink">{m.communities[c]}</h3>
                {(["secondaire", "primaire"] as const).map((st) => (
                  <div key={st} className="mt-6">
                    <p className="text-sm font-semibold text-muted">{m.stages[st]}</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {ref.subjects.filter((s) => s.community === c && s.stage === st && s.isOpen).map((s) => (
                        <li key={s.slug}>
                          <Link
                            href={`/professeurs?cote=${c}&matiere=${s.slug}`}
                            className="press inline-flex rounded-full bg-canvas px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-brand-soft hover:text-brand-ink"
                          >
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------- FAQ */}
      <section aria-labelledby="faq">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }}
        />
        <div className="container-page grid gap-10 py-20 md:grid-cols-12 md:gap-8 md:py-32">
          <div className="md:col-span-4">
            <SectionHead id="faq" title={m.home.faqTitle} />
          </div>
          <div className="md:col-span-8">
            {faq.map((f, i) => (
              <Reveal key={f.q} delay={i * 60}>
                <details className="group border-b border-black/[0.08] py-5 first:pt-0 md:first:pt-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-canvas text-xl leading-none font-normal text-ink-2 transition-transform duration-500 ease-[var(--ease-spring)] group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-2xl pt-3 text-ink-2">{f.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Orientation */}
      <section aria-labelledby="orientation" className="bg-canvas">
        <Reveal className="container-page flex flex-col items-center py-20 text-center md:py-28">
          <Clover size={72} accepted={3} pending={1} />
          <h2 id="orientation" className="mt-8 text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-ink md:text-[2.875rem]">{m.home.orientationTitle}</h2>
          <p className="mt-4 max-w-xl text-lg text-ink-2">{m.home.orientationLead}</p>
          <Link href="/orientation" className={buttonClass("primary", "lg", "mt-8")}>{m.home.orientationCta}</Link>
        </Reveal>
      </section>
    </>
  );
}
