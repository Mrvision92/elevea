import { Wordmark } from "@/components/site/Wordmark";
import { cn } from "@/lib/cn";

/**
 * Carte cadeau au format carte bancaire (85,6 × 54 mm) : le seul visuel « objet » du parcours cadeau.
 * Le ruban est un trait fin, dans l'esprit des dessins de l'accueil.
 */
export function GiftCard({
  credits,
  perCourse = 2,
  code,
  recipient,
  className,
}: {
  credits: number;
  perCourse?: number;
  /** Code réel, ou rien : un code fictif grisé est montré. */
  code?: string;
  recipient?: string | null;
  className?: string;
}) {
  const courses = Math.floor(credits / perCourse);
  return (
    <div
      className={cn(
        "@container relative isolate grid aspect-[1.586] w-full grid-rows-[auto_1fr_auto] overflow-hidden rounded-[clamp(18px,4.5cqi,26px)] bg-[linear-gradient(150deg,#5a1ecb_0%,#7a36ea_55%,#9756f6_100%)] p-[6.5%] text-white shadow-[0_30px_60px_-24px_rgb(90_30_203/0.55)]",
        className,
      )}
    >
      {/* Ruban : deux traits fins qui se croisent, et le nœud. */}
      <svg aria-hidden viewBox="0 0 320 202" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 -z-10 size-full text-white/25" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M212 0v202" />
        <path d="M0 64h320" />
        <path d="M212 64c-14-22-40-30-44-16-4 13 22 18 44 16zm0 0c14-22 40-30 44-16 4 13-22 18-44 16z" />
        <path d="M212 64c-6 12-14 22-24 30M212 64c6 12 14 22 24 30" />
      </svg>
      <Wordmark tone="dark" className="h-[clamp(1.25rem,8cqi,2rem)] self-start justify-self-start md:h-[clamp(1.25rem,8cqi,2rem)]" />
      <div className="self-center">
        <p className="font-display text-[clamp(1.75rem,14cqi,3.75rem)] leading-none font-bold tracking-[-0.04em] tnum">
          {credits} <span className="text-[0.42em] font-semibold tracking-normal">crédits</span>
        </p>
        <p className="mt-1.5 text-[clamp(0.75rem,3.8cqi,0.9375rem)] text-white/85">
          {courses} cours de {perCourse} h{recipient ? ` · pour ${recipient}` : ""}
        </p>
      </div>
      <p className={cn("font-mono text-[clamp(0.75rem,5cqi,1.25rem)] font-semibold tracking-[0.16em]", code ? "text-white" : "text-white/45")}>
        <span className="sr-only">Carte cadeau, code : </span>
        {code ?? "XXXX-XXXX-XXXX"}
      </p>
    </div>
  );
}
