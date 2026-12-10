import "server-only";
import { headers } from "next/headers";

/**
 * Limiteur de tentatives en mémoire (fenêtre fixe), pour les formulaires
 * publics : connexion, inscription, e-mails de confirmation, demande de conseil.
 *
 * Supabase Auth applique ses propres limites par adresse IP, mais les appels
 * partent ici du serveur Next : Supabase voit l'IP du serveur, pas celle du
 * visiteur. Ce limiteur restitue une limite par visiteur et par adresse e-mail.
 *
 * Limite connue : l'état est propre à chaque instance du serveur. Derrière
 * plusieurs instances (ou en serverless), il faut un stockage partagé
 * (table Postgres, Redis…) pour une limite globale.
 */
type Bucket = { count: number; resetAt: number };

const g = globalThis as unknown as { __eleveaRateLimit?: Map<string, Bucket> };
const buckets = (g.__eleveaRateLimit ??= new Map<string, Bucket>());

function sweep(now: number) {
  if (buckets.size < 5_000) return;
  for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
}

export type Limit = { key: string; max: number; windowMs: number };

/** Vrai si l'une des limites est déjà atteinte (sans compter de nouvelle tentative). */
export function isLimited(limits: Limit[]): boolean {
  const now = Date.now();
  return limits.some(({ key, max }) => {
    const b = buckets.get(key);
    return Boolean(b && b.resetAt > now && b.count >= max);
  });
}

/** Compte une tentative pour chacune des limites. */
export function hit(limits: Limit[]): void {
  const now = Date.now();
  sweep(now);
  for (const { key, windowMs } of limits) {
    const b = buckets.get(key);
    if (!b || b.resetAt <= now) buckets.set(key, { count: 1, resetAt: now + windowMs });
    else b.count += 1;
  }
}

/** Vérifie puis compte : renvoie vrai si la tentative doit être refusée. */
export function consume(limits: Limit[]): boolean {
  if (isLimited(limits)) return true;
  hit(limits);
  return false;
}

export function reset(keys: string[]): void {
  for (const key of keys) buckets.delete(key);
}

/**
 * Adresse IP du visiteur, telle que transmise par le proxy d'hébergement.
 * À n'utiliser que derrière un proxy qui réécrit ces en-têtes (Vercel, Nginx…).
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "inconnue";
}

export const TOO_MANY = "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
