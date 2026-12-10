import Image from "next/image";
import { brand } from "@/config/brand";
import { cn } from "@/lib/cn";

/** Logo Elevea. La hauteur se règle avec `className` (h-7 par défaut). */
export function Wordmark({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <Image
      src={tone === "dark" ? brand.logo.onDark : brand.logo.color}
      alt={brand.name}
      width={brand.logo.width}
      height={brand.logo.height}
      sizes="128px"
      loading="eager"
      className={cn("h-7 w-auto select-none md:h-8", className)}
      draggable={false}
    />
  );
}
