import type { MethodStep } from "@/lib/catalog";

/** La méthode du professeur, illustrée par un exercice résolu étape par étape. */
export function MethodBoard({ steps, teacherName }: { steps: MethodStep[]; teacherName: string }) {
  if (!steps.length) return null;
  return (
    <figure className="board-paper overflow-hidden rounded-[var(--radius-card)] shadow-[var(--shadow-soft)] ring-1 ring-black/5">
      <ol className="divide-y divide-line/70">
        {steps.map((s, i) => (
          <li key={i} className="grid gap-2 px-5 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-6 md:px-8">
            <p className="flex items-baseline gap-3">
              <span className="w-5 shrink-0 text-sm font-semibold text-muted tnum">{i + 1}</span>
              <span className="text-[1.65rem] leading-tight font-medium tracking-tight text-ink tnum md:text-[1.9rem]">{s.expr}</span>
            </p>
            <p className="flex gap-2.5 pl-8 text-[0.9375rem] leading-relaxed text-brand-ink md:pl-0">
              <svg aria-hidden width="22" height="14" viewBox="0 0 22 14" className="mt-1.5 shrink-0">
                <path d="M1 7c5-4 11-4 18 0m-4-4 4 4-4 4" fill="none" stroke="#6D2CDF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {s.note}
            </p>
          </li>
        ))}
      </ol>
      <figcaption className="border-t border-line/70 bg-white/70 px-5 py-3 text-sm text-muted md:px-8">
        Exercice rédigé par {teacherName} pour montrer sa façon d&apos;expliquer.
      </figcaption>
    </figure>
  );
}
