import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * Le trèfle d’Elevea : quatre pétales = les quatre places d'un groupe.
 * Pétale brillant = élève accepté, pétale pointillé = demande en attente,
 * pétale gris = place libre. Les pétales se remplissent dans le sens horaire.
 *
 * Composant pur (aucun état) : utilisable côté serveur comme côté client.
 */
const PETALS = [
  { angle: -135, light: "#b99cf3", base: "#5a1ecb", deep: "#3c0f99" },
  { angle: -45, light: "#c6a5fb", base: "#7a36ea", deep: "#5418c4" },
  { angle: 45, light: "#d9c0fe", base: "#9756f6", deep: "#6c2fd8" },
  { angle: 135, light: "#ecdcff", base: "#b77cfb", deep: "#8a4ee6" },
] as const;

// Lumière venant du haut à gauche, quelle que soit l'orientation du pétale.
const LIGHT = { x: -0.55, y: -0.83 };

function highlight(angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180;
  const lx = LIGHT.x * Math.cos(a) + LIGHT.y * Math.sin(a);
  const ly = -LIGHT.x * Math.sin(a) + LIGHT.y * Math.cos(a);
  return { x: 50 + lx * 26, y: 50 + ly * 30 };
}

type State = "filled" | "pending" | "empty";

export function Clover({
  size = 20,
  fluid = false,
  accepted = 4,
  pending = 0,
  tone = "light",
  animate = false,
  delay = 0,
  step = 170,
  label,
  className,
  style,
}: {
  size?: number;
  /** La taille vient de `className` (ex. « size-36 md:size-52 ») : `size` sert alors de repère pour l'ombre. */
  fluid?: boolean;
  accepted?: number;
  pending?: number;
  tone?: "light" | "dark";
  /** Les pétales remplis apparaissent un à un (respecte « réduire les animations »). */
  animate?: boolean;
  delay?: number;
  step?: number;
  /** Texte lu par les lecteurs d'écran ; sans texte, le trèfle est décoratif. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  // Géométrie en pourcentages : le trèfle s'adapte à la taille de son conteneur.
  const L = 42;
  const W = 30;
  const d = 27;
  const big = size >= 40;
  const dash = Math.max(1.25, size * 0.018);

  const states: State[] = PETALS.map((_, i) => (i < accepted ? "filled" : i < accepted + pending ? "pending" : "empty"));

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("clover inline-block shrink-0 align-middle", !/\b(absolute|fixed)\b/.test(className ?? "") && "relative", className)}
      style={{
        width: fluid ? undefined : size,
        height: fluid ? undefined : size,
        filter: big ? `drop-shadow(0 ${size * 0.05}px ${size * 0.07}px rgb(80 64 210 / 0.22))` : undefined,
        ...style,
      }}
    >
      {PETALS.map((p, i) => {
        const a = (p.angle * Math.PI) / 180;
        const h = highlight(p.angle);
        const state = states[i]!;
        const shine = `radial-gradient(ellipse 40% 36% at ${h.x}% ${h.y}%, rgb(255 255 255 / ${state === "filled" ? 0.85 : 0.9}), rgb(255 255 255 / 0) 100%)`;
        let background: string;
        let border: string | undefined;
        if (state === "filled") {
          background = `${shine}, radial-gradient(ellipse 115% 125% at ${h.x}% ${h.y}%, ${p.light} 0%, ${p.base} 50%, ${p.deep} 100%)`;
        } else if (state === "pending") {
          background = tone === "dark" ? "rgb(255 255 255 / 0.12)" : `${shine}, ${p.base}1f`;
          border = `${dash}px dashed ${tone === "dark" ? "rgb(255 255 255 / 0.8)" : p.base}`;
        } else {
          background =
            tone === "dark"
              ? "rgb(255 255 255 / 0.14)"
              : `${shine}, radial-gradient(ellipse 115% 125% at ${h.x}% ${h.y}%, #f4f4f8 0%, #dadae2 55%, #c3c3ce 100%)`;
        }
        return (
          <span
            key={p.angle}
            className="absolute"
            style={{
              left: `${50 + d * Math.cos(a) - L / 2}%`,
              top: `${50 + d * Math.sin(a) - W / 2}%`,
              width: `${L}%`,
              height: `${W}%`,
              transform: `rotate(${p.angle}deg)`,
            }}
          >
            <span
              key={state}
              className={cn(
                "block h-full w-full rounded-[50%]",
                animate && state === "filled" && "petal-pop",
                state === "pending" && big && "petal-breathe",
              )}
              style={{
                background,
                border,
                boxSizing: "border-box",
                animationDelay: animate && state === "filled" ? `${delay + i * step}ms` : undefined,
              }}
            />
          </span>
        );
      })}
    </span>
  );
}
