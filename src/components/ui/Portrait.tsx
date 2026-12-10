import Image from "next/image";
import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";

// Teintes douces des quatre pétales.
const palettes = [
  { from: "#eef0ff", to: "#dcdfff", fg: "#4338ca" },
  { from: "#f3edff", to: "#e2d3ff", fg: "#5a1ecb" },
  { from: "#f8efff", to: "#ecd9ff", fg: "#7e34e0" },
  { from: "#fdf0fb", to: "#f5d9f1", fg: "#a3389f" },
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function portraitUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/portraits/${path}`;
}

/**
 * Portrait d'un professeur. Sans photo fournie par la personne, on affiche un
 * monogramme typographique — jamais une photo illustrative.
 */
export function Portrait({
  name,
  path,
  alt,
  size = 64,
  className,
  rounded = "full",
  priority = false,
  sizes,
}: {
  name: string;
  path?: string | null;
  alt?: string | null;
  size?: number;
  className?: string;
  rounded?: "full" | "card";
  priority?: boolean;
  sizes?: string;
}) {
  const url = portraitUrl(path);
  const radius = rounded === "full" ? "rounded-full" : "rounded-[32%]";
  if (url) {
    return (
      <span className={cn("relative block overflow-hidden bg-surface", radius, className)} style={{ width: size, height: size }}>
        <Image src={url} alt={alt ?? `Portrait de ${name}`} fill sizes={sizes ?? `${size}px`} className="object-cover" preload={priority} quality={75} />
      </span>
    );
  }
  const p = palettes[hash(name) % palettes.length]!;
  return (
    <span
      role="img"
      aria-label={`${name} (portrait à venir)`}
      className={cn("relative flex shrink-0 items-center justify-center overflow-hidden font-semibold select-none", radius, className)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(ellipse 60% 45% at 30% 20%, rgb(255 255 255 / 0.9), rgb(255 255 255 / 0) 100%), linear-gradient(150deg, ${p.from}, ${p.to})`,
        color: p.fg,
        fontSize: Math.round(size * 0.36),
        letterSpacing: "-0.03em",
      }}
    >
      <span className="relative font-display">{initials(name)}</span>
    </span>
  );
}
