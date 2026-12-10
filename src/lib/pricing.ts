/**
 * Packs de crédits. Source de vérité : app_settings.credit_packs (base de données).
 * Les valeurs ci-dessous ne servent que si la base ne répond pas.
 *
 * 1 crédit = 1 heure de cours. Un cours dure 2 h : il utilise 2 crédits.
 */
export type CreditPack = { credits: number; unitPriceCents: number };

export const DEFAULT_CREDIT_PACKS: CreditPack[] = [
  { credits: 2, unitPriceCents: 1500 },
  { credits: 10, unitPriceCents: 1350 },
  { credits: 20, unitPriceCents: 1200 },
];

/** Cartes cadeaux (app_settings.gift_card_packs) : 6, 12 ou 18 crédits, soit 3, 6 ou 9 cours de 2 h. */
export const DEFAULT_GIFT_CARD_PACKS: CreditPack[] = [
  { credits: 6, unitPriceCents: 1500 },
  { credits: 12, unitPriceCents: 1350 },
  { credits: 18, unitPriceCents: 1350 },
];

/** Crédits utilisés par un cours : un par heure (même règle que la base, _course_credits). */
export function creditsPerCourse(courseMinutes: number): number {
  return Math.max(1, Math.ceil(courseMinutes / 60));
}

/** Nombre de cours complets que permet un nombre de crédits. */
export const coursesFor = (credits: number, perCourse: number) => Math.floor(credits / Math.max(1, perCourse));

/** Lit et valide la colonne jsonb ; ignore toute entrée mal formée. */
export function parseCreditPacks(raw: unknown, fallback: CreditPack[] = DEFAULT_CREDIT_PACKS): CreditPack[] {
  if (!Array.isArray(raw)) return fallback;
  const packs = raw
    .map((p) => {
      const credits = Number((p as Record<string, unknown>)?.credits);
      const unitPriceCents = Number((p as Record<string, unknown>)?.unit_price_cents);
      return { credits, unitPriceCents };
    })
    .filter((p) => Number.isInteger(p.credits) && p.credits >= 1 && p.credits <= 100 && Number.isInteger(p.unitPriceCents) && p.unitPriceCents >= 100 && p.unitPriceCents <= 100000)
    .sort((a, b) => a.credits - b.credits);
  return packs.length ? packs : fallback;
}

export const packTotalCents = (p: CreditPack) => p.credits * p.unitPriceCents;

/** Économie réelle par rapport au prix à l'unité, en centimes et en pourcentage arrondi. */
export function packSaving(p: CreditPack, basePriceCents: number) {
  const cents = Math.max(0, p.credits * (basePriceCents - p.unitPriceCents));
  const percent = basePriceCents > 0 ? Math.round((1 - p.unitPriceCents / basePriceCents) * 100) : 0;
  return { cents, percent };
}

/** Prix d'une heure (un crédit) selon le pack : « de 12 € à 15 € ». Avec `perCourse`, prix d'un cours. */
export function unitPriceRangeLabel(packs: CreditPack[], format: (cents: number) => string, perCourse = 1): string {
  const units = packs.map((p) => p.unitPriceCents * perCourse);
  const min = Math.min(...units);
  const max = Math.max(...units);
  return min === max ? format(min) : `de ${format(min)} à ${format(max)}`;
}
