import { m } from "@/i18n";

/** Exemple anonymisé et explicitement illustratif de compte rendu. */
export function ReportExample() {
  const rows = [
    { k: "Aujourd'hui", v: "isoler une inconnue." },
    { k: "Acquis", v: "diviser chaque membre par le même nombre." },
    { k: "À revoir", v: "le signe moins." },
    { k: "Avant mercredi", v: "refaire l'exercice 3." },
  ];
  return (
    <figure className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-pop)] ring-1 ring-black/[0.05] md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-sm font-semibold whitespace-nowrap text-ink">Compte rendu · Élève A.</p>
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted">{m.home.reportExampleLabel}</span>
      </div>
      <dl className="mt-5 divide-y divide-line">
        {rows.map((r) => (
          <div key={r.k} className="grid grid-cols-[8.5rem_1fr] gap-3 py-3 text-[0.9375rem]">
            <dt className="font-semibold text-ink">{r.k}</dt>
            <dd className="text-ink-2">{r.v}</dd>
          </div>
        ))}
      </dl>
      <figcaption className="mt-4 text-sm text-muted">Rédigé par le professeur juste après le cours, visible dans votre espace.</figcaption>
    </figure>
  );
}
