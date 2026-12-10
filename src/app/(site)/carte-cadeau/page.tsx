import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getReference } from "@/lib/catalog";
import { coursesFor, packTotalCents } from "@/lib/pricing";
import { formatPrice } from "@/lib/format";
import { buttonClass } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { GiftCard } from "@/components/pricing/GiftCard";
import { PackFace } from "@/components/pricing/PackFace";

export const metadata: Metadata = pageMetadata({
  title: "Carte cadeau : offrir des heures de cours en ligne",
  description:
    "Offrez 6, 12 ou 18 heures de cours en petit groupe de quatre, avec des professeurs certifiés. La famille ajoute la carte à son compte et choisit ses cours. Valable 2 ans.",
  path: "/carte-cadeau",
});

export default async function GiftCardPage() {
  const { settings } = await getReference();
  const { giftCardPacks: packs, creditPriceCents: base, creditsPerCourse: perCourse, referralMinCredits, referralRewardCredits, birthdayGiftCredits } = settings;
  const middle = packs[Math.min(1, packs.length - 1)]!;
  const sizes = packs.map((p) => p.credits).join(", ").replace(/, (\d+)$/, " ou $1");

  return (
    <>
      <section aria-labelledby="titre" className="overflow-hidden">
        <div className="container-page grid items-center gap-12 py-14 md:grid-cols-12 md:gap-8 md:py-24">
          <Reveal className="md:col-span-6">
            <h1 id="titre" className="text-[2.5rem] leading-[1.04] font-bold tracking-[-0.035em] text-balance text-ink md:text-[3.5rem]">
              Offrez des heures de cours.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-ink-2 md:text-xl">
              Une carte de {sizes} crédits : autant d&apos;heures en petit groupe de quatre, avec un professeur certifié. Valable 2 ans.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={`/parent/cadeaux?pack=${middle.credits}#offrir`} className={buttonClass("primary", "lg")}>Offrir une carte</Link>
              <Link href="/cadeau" className={buttonClass("secondary", "lg")}>J&apos;ai reçu une carte</Link>
            </div>
          </Reveal>
          <Reveal delay={120} className="md:col-span-5 md:col-start-8">
            <GiftCard credits={middle.credits} perCourse={perCourse} className="mx-auto max-w-[26rem] -rotate-3" />
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="cartes" className="bg-canvas">
        <div className="container-page py-20 md:py-28">
          <h2 id="cartes" className="text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-ink md:text-[2.5rem]">Choisir la carte</h2>
          <ul className="mt-10 grid items-stretch gap-4 lg:grid-cols-3 lg:gap-5">
            {packs.map((p, i) => (
              <Reveal as="li" key={p.credits} delay={i * 90}>
                <Link
                  href={`/parent/cadeaux?pack=${p.credits}#offrir`}
                  aria-label={`Offrir une carte de ${p.credits} crédits, ${formatPrice(packTotalCents(p))}`}
                  className="lift group flex h-full flex-col rounded-[var(--radius-card)] bg-white p-6 text-ink shadow-[var(--shadow-soft)] md:p-8"
                >
                  <PackFace
                    pack={p}
                    basePriceCents={base}
                    perCourse={perCourse}
                    rhythm={`${coursesFor(p.credits, perCourse)} cours de ${perCourse} h à offrir`}
                    footer={
                      <span className={buttonClass("primary", "md", "w-full")}>
                        Offrir · {formatPrice(packTotalCents(p))}
                        <span aria-hidden className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-1">→</span>
                      </span>
                    }
                  />
                </Link>
              </Reveal>
            ))}
          </ul>
          <p className="mt-8 text-sm text-muted">Visa, Mastercard, Bancontact ou PayPal · paiement sécurisé par Stripe · un compte parent Elevea est nécessaire pour acheter</p>
        </div>
      </section>

      <section aria-labelledby="comment">
        <div className="container-page grid gap-10 py-20 md:grid-cols-12 md:gap-8 md:py-28">
          <h2 id="comment" className="text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-ink md:col-span-4 md:text-[2.5rem]">Comment ça marche</h2>
          <ol className="grid gap-8 md:col-span-8 md:grid-cols-3 md:gap-6">
            {[
              ["Vous payez la carte", "Depuis votre espace parent. Ajoutez un prénom et un mot si vous le souhaitez."],
              ["Vous offrez le code", "Il s'affiche aussitôt\u00a0: copiez-le, envoyez-le par e-mail ou WhatsApp, ou écrivez-le sur une carte."],
              ["La famille l'ajoute", "Depuis son compte, en un clic\u00a0: les crédits arrivent sur son solde et l'élève choisit ses cours."],
            ].map(([t, b], i) => (
              <li key={t}>
                <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand tnum">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-ink">{t}</h3>
                <p className="mt-2 text-ink-2">{b}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="aussi" className="bg-canvas">
        <div className="container-page grid gap-4 py-20 md:grid-cols-2 md:py-28">
          <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)] md:p-8">
            <h2 id="aussi" className="text-xl font-semibold text-ink">Parrainez une famille</h2>
            <p className="mt-2 text-ink-2">
              Chaque parent a son lien de parrainage. Quand une famille s&apos;inscrit avec lui et achète un pack d&apos;au moins {referralMinCredits} crédits,
              le parrain reçoit {referralRewardCredits > 1 ? `${referralRewardCredits} crédits offerts` : "1 crédit offert"}.
            </p>
            <Link href="/parent/cadeaux" className={buttonClass("quiet", "md", "mt-4")}>Mon lien de parrainage →</Link>
          </div>
          <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)] md:p-8">
            <h2 className="text-xl font-semibold text-ink">Un cadeau pour chaque anniversaire</h2>
            <p className="mt-2 text-ink-2">
              Le jour de son anniversaire, chaque élève qui a déjà suivi un cours reçoit {birthdayGiftCredits > 1 ? `${birthdayGiftCredits} crédits` : "1 crédit"} sur le solde de sa famille.
              Il suffit d&apos;ajouter sa date dans la fiche de l&apos;enfant.
            </p>
            <Link href="/parent/enfants" className={buttonClass("quiet", "md", "mt-4")}>Ajouter une date →</Link>
          </div>
        </div>
      </section>
    </>
  );
}
