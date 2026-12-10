import { cn } from "@/lib/cn";
import { Clover } from "./Clover";

/**
 * Remplissage d'un groupe de 4, dessiné par le trèfle :
 * pétale brillant = élève accepté, pétale pointillé = demande en attente,
 * pétale gris = place libre.
 */
export function GroupMeter({
  accepted,
  pending = 0,
  capacity,
  className,
  showLabel = true,
  tone = "light",
  size = 20,
}: {
  accepted: number;
  pending?: number;
  capacity: number;
  className?: string;
  showLabel?: boolean;
  tone?: "light" | "dark";
  size?: number;
}) {
  const label =
    accepted >= capacity
      ? `Complet : ${capacity}/${capacity} élèves`
      : accepted === 0 && pending === 0
        ? `${capacity} places libres`
        : `${accepted}/${capacity} accepté${accepted > 1 ? "s" : ""}${pending ? ` · ${pending} en attente` : ""}`;
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Clover size={size} accepted={accepted} pending={pending} tone={tone} />
      {showLabel ? (
        <span className={cn("text-sm font-medium tnum", tone === "dark" ? "text-white/80" : "text-ink-2")}>{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );
}
