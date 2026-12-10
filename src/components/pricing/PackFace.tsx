import type { CSSProperties, ReactNode } from "react";
import { formatPrice } from "@/lib/format";
import { coursesFor, packSaving, packTotalCents, type CreditPack } from "@/lib/pricing";
import { cn } from "@/lib/cn";

/** Ce que permet un pack, en cours de 2 h, pour aider le parent à choisir. */
export function packRhythm(courses: number, courseHours: number): string {
  if (courses <= 1) return `1 cours de ${courseHours} h, pour essayer un prof et son groupe`;
  return `${courses} cours de ${courseHours} h, un par semaine`;
}

/**
 * Une gélule par cours, un point par crédit (= une heure) : « 1 cours = 2 crédits »
 * se lit sans phrase. Cinq gélules par ligne, comme cinq semaines.
 * Elles sautillent au survol de la carte.
 */
export function Tokens({ courses, perCourse, inverse }: { courses: number; perCourse: number; inverse?: boolean }) {
  return (
    <span aria-hidden className="grid grid-cols-[repeat(5,max-content)] content-start gap-1.5 lg:min-h-[2.375rem]">
      {Array.from({ length: courses }, (_, i) => (
        <span
          key={i}
          className={cn("token flex gap-[3px] rounded-full p-[3px]", inverse ? "bg-white/20" : "bg-brand/10")}
          style={{ "--i": i } as CSSProperties}
        >
          {Array.from({ length: perCourse }, (_, k) => (
            <span
              key={k}
              className={cn(
                "block size-2.5 rounded-full",
                inverse
                  ? "bg-[radial-gradient(circle_at_35%_30%,#ffffff,#ece2ff_60%,#d9c6ff)]"
                  : "bg-[radial-gradient(circle_at_35%_30%,#d9c0fe,#9756f6_55%,#6d2cdf)]",
              )}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

/**
 * Carte d'un pack de crédits, partagée par l'accueil et le formulaire d'achat.
 * 1 crédit = 1 heure de cours ; un cours de 2 h utilise 2 crédits. Le prix de l'heure
 * est le chiffre principal (c'est lui qui baisse avec le pack) ; le prix du cours, le
 * total et l'économie suivent. Tous les montants sont calculés à partir du prix réel.
 */
export function PackFace({
  pack,
  basePriceCents,
  perCourse = 2,
  best,
  inverse,
  rhythm,
  footer,
  className,
}: {
  pack: CreditPack;
  basePriceCents: number;
  /** Crédits utilisés par un cours (un par heure). */
  perCourse?: number;
  best?: boolean;
  /** Carte pleine violette (pack mis en avant). */
  inverse?: boolean;
  /** Phrase sous le titre (par défaut : le rythme des cours). */
  rhythm?: string;
  footer?: ReactNode;
  className?: string;
}) {
  const saving = packSaving(pack, basePriceCents);
  const courses = coursesFor(pack.credits, perCourse);
  const muted = inverse ? "text-white/75" : "text-ink-2";
  return (
    <span className={cn("@container flex h-full w-full min-w-0 flex-col text-left", className)}>
      <span className="flex items-center justify-between gap-3">
        <span className="font-display text-xl font-bold tracking-[-0.01em] tnum">{pack.credits} crédits</span>
        {best ? (
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", inverse ? "bg-white text-brand-ink" : "bg-brand text-white")}>
            Meilleur prix
          </span>
        ) : saving.percent > 0 ? (
          <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-xs font-bold text-success tnum">−{saving.percent} %</span>
        ) : null}
      </span>
      {/* En trois colonnes, deux lignes réservées : les prix restent alignés d'une carte à l'autre. */}
      <span className={cn("mt-1 line-clamp-2 text-sm lg:min-h-10", muted)}>{rhythm ?? packRhythm(courses, perCourse)}</span>

      <span className="mt-4">
        <Tokens courses={courses} perCourse={perCourse} inverse={inverse} />
      </span>

      <span className="mt-6 flex flex-col gap-1 @[17rem]:flex-row @[17rem]:items-baseline @[17rem]:gap-2">
        <span className="font-display text-[3rem] leading-none font-bold tracking-[-0.04em] tnum">{formatPrice(pack.unitPriceCents)}</span>
        <span className={cn("text-[0.9375rem]", muted)}>l&apos;heure de cours</span>
      </span>

      <span className={cn("mt-3 flex flex-col text-sm tnum", muted)}>
        <span>
          {formatPrice(pack.unitPriceCents * perCourse)} le cours de {perCourse} h · {formatPrice(packTotalCents(pack))} au total
        </span>
        {saving.cents > 0 ? (
          <span className={cn("font-semibold", inverse ? "text-white" : "text-success")}>{formatPrice(saving.cents)} d&apos;économie</span>
        ) : (
          <span>Prix à l&apos;unité</span>
        )}
      </span>

      {footer ? <span className="mt-auto pt-7">{footer}</span> : null}
    </span>
  );
}
