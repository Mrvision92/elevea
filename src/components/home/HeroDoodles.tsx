import type { CSSProperties, ReactNode } from "react";

/**
 * Quelques objets d'école dessinés au trait autour de l'accroche.
 *
 * Volontairement rares et pâles : ils se tracent une fois au chargement, puis
 * bougent à peine. Traits SVG uniquement (aucun flou, aucun backdrop-filter).
 * Sans animation si l'appareil le demande.
 */
type Doodle = {
  /** Position et taille (classes Tailwind). */
  className: string;
  /** Retard du tracé, en millisecondes. */
  delay: number;
  /** Durée d'un aller-retour du flottement, en secondes. */
  float: number;
  /** Inclinaison de départ, en degrés. */
  tilt: number;
  viewBox?: string;
  /** Épaisseur du trait dans le repère du dessin (réglée pour un trait d'environ 2,5 px à l'écran). */
  stroke?: number;
  paths: ReactNode;
};

const p = (d: string) => <path d={d} pathLength={1} />;

const DOODLES: Doodle[] = [
  {
    // Crayon
    className: "left-[5%] top-[7%] size-7 md:left-[9%] md:top-[20%] md:size-10",
    delay: 700,
    float: 13,
    tilt: -8,
    paths: (
      <>
        {p("M5 19l1.2-4.4L16.5 4.3a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L9.4 17.8z")}
        {p("M14.8 6l3.2 3.2")}
        {p("M6.2 14.6l3.2 3.2")}
      </>
    ),
  },
  {
    // Toque de diplômé
    className: "right-[5%] top-[10%] size-8 md:right-[10%] md:top-[15%] md:size-11",
    delay: 900,
    float: 15,
    tilt: 6,
    paths: (
      <>
        {p("M2.5 9.5 12 5l9.5 4.5L12 14z")}
        {p("M6.5 11.5v4c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3v-4")}
        {p("M21.5 9.5v5")}
      </>
    ),
  },
  {
    // Vague
    className: "hidden md:block md:left-[15%] md:top-[60%] md:h-7 md:w-14",
    delay: 1100,
    float: 11,
    tilt: 0,
    viewBox: "0 7 21 10.5",
    stroke: 0.95,
    paths: p("M1 12c2.2-3.2 4.3-3.2 6.5 0s4.3 3.2 6.5 0 4.3-3.2 6.5 0"),
  },
  {
    // Règle
    className: "hidden md:block md:right-[7%] md:top-[56%] md:size-11",
    delay: 1300,
    float: 14,
    tilt: -4,
    paths: (
      <>
        {p("M3.5 15.5 15.5 3.5l5 5-12 12z")}
        {p("M7 12l2 2")}
        {p("M10 9l1.4 1.4")}
        {p("M13 6l2 2")}
      </>
    ),
  },
  {
    // Livre ouvert
    className: "hidden lg:block lg:left-[6%] lg:top-[80%] lg:size-9",
    delay: 1500,
    float: 16,
    tilt: 4,
    paths: (
      <>
        {p("M3 6.5c3-1.2 6-1 9 1 3-2 6-2.2 9-1v11.5c-3-1.2-6-1-9 1-3-2-6-2.2-9-1z")}
        {p("M12 7.5V19")}
      </>
    ),
  },
  {
    // Signe plus
    className: "hidden lg:block lg:right-[19%] lg:top-[82%] lg:size-5",
    delay: 1700,
    float: 12,
    tilt: 0,
    paths: p("M12 5v14M5 12h14"),
  },
];

export function HeroDoodles() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {DOODLES.map((d, i) => (
        <svg
          key={i}
          viewBox={d.viewBox ?? "0 0 24 24"}
          fill="none"
          stroke="currentColor"
          strokeWidth={d.stroke ?? 1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`doodle absolute overflow-visible text-[#b18af5] ${d.className}`}
          style={{ "--dd": `${d.delay}ms`, "--df": `${d.float}s`, "--dt": `${d.tilt}deg`, rotate: `${d.tilt}deg` } as CSSProperties}
        >
          {d.paths}
        </svg>
      ))}
    </div>
  );
}
