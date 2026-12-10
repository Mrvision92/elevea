import Link from "next/link";
import type { ReactNode } from "react";

/** Compteur cliquable de la vue d'ensemble (valeurs issues de requêtes réelles). */
export function Stat({ label, value, href, hint, highlight = false }: { label: string; value: ReactNode; href?: string; hint?: ReactNode; highlight?: boolean }) {
  const inner = (
    <>
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className={`mt-1 block text-3xl font-semibold tracking-tight tnum ${highlight ? "text-brand" : "text-ink"}`}>{value}</span>
      {hint ? <span className="mt-1 block text-sm text-ink-2">{hint}</span> : null}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line transition hover:ring-brand">
      {inner}
    </Link>
  ) : (
    <div className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">{inner}</div>
  );
}
