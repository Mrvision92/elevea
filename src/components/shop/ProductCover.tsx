import Image from "next/image";
import { cn } from "@/lib/cn";
import type { ProductKind, ProductTone } from "@/lib/shop";

const tones: Record<ProductTone, { box: string; chip: string; line: string }> = {
  violet: { box: "bg-[linear-gradient(150deg,#5a1ecb_0%,#7a36ea_55%,#9756f6_100%)] text-white", chip: "bg-white/18 text-white", line: "text-white/30" },
  lilas: { box: "bg-[linear-gradient(160deg,#f3ecff_0%,#e6d9ff_100%)] text-ink", chip: "bg-white text-brand", line: "text-brand/25" },
  nuit: { box: "bg-[linear-gradient(160deg,#1b1530_0%,#2a1f4d_100%)] text-white", chip: "bg-white/12 text-white", line: "text-white/20" },
};

/**
 * Couverture typographique d'un guide ou d'une vidéo : titre, format et un trait fin
 * (page cornée pour un PDF, bouton lecture pour une vidéo). Aucune image d'illustration.
 */
export function ProductCover({
  kind,
  title,
  tone,
  className,
  size = "md",
  coverUrl,
  sizes = "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw",
  priority,
  alt = "",
}: {
  kind: ProductKind;
  title: string;
  tone: ProductTone;
  className?: string;
  size?: "md" | "lg";
  coverUrl?: string | null;
  sizes?: string;
  priority?: boolean;
  alt?: string;
}) {
  const t = tones[tone] ?? tones.violet;
  if (coverUrl) {
    return (
      <div className={cn("@container relative isolate aspect-[4/3] overflow-hidden rounded-[22px] bg-brand-soft", className)}>
        <Image src={coverUrl} alt={alt} fill sizes={sizes} priority={priority} quality={85} className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.03]" />
        <span className="absolute top-[5%] left-[5%] rounded-full bg-white/92 px-2.5 py-1 text-[clamp(0.625rem,3.4cqi,0.75rem)] font-bold tracking-[0.08em] text-brand uppercase shadow-sm backdrop-blur">
          {kind === "video" ? "Vidéo" : "Guide PDF"}
        </span>
      </div>
    );
  }
  return (
    <div className={cn("@container relative isolate flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[22px] p-[7%]", t.box, className)}>
      <svg aria-hidden viewBox="0 0 160 120" className={cn("pointer-events-none absolute -right-[6%] -bottom-[8%] -z-10 w-[62%]", t.line)} fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        {kind === "video" ? (
          <>
            <circle cx="96" cy="68" r="44" />
            <path d="M84 48v40l32-20z" />
          </>
        ) : (
          <>
            <path d="M62 18h52l26 26v76H62z" />
            <path d="M114 18v26h26" />
            <path d="M76 62h48M76 76h48M76 90h32" />
          </>
        )}
      </svg>
      <span className={cn("self-start rounded-full px-2.5 py-1 text-[clamp(0.625rem,3.6cqi,0.8125rem)] font-bold tracking-[0.08em] uppercase", t.chip)}>
        {kind === "video" ? "Vidéo" : "Guide PDF"}
      </span>
      <p
        className={cn(
          "line-clamp-3 max-w-[85%] font-display leading-[1.08] font-bold tracking-[-0.025em] text-balance",
          size === "lg" ? "text-[clamp(1.25rem,8.5cqi,2.375rem)]" : "text-[clamp(1.125rem,8cqi,1.75rem)]",
        )}
      >
        {title}
      </p>
    </div>
  );
}
