import Link from "next/link";
import { cn } from "@/lib/cn";

/** Filtres sous forme de liens (fonctionnent sans JavaScript, état dans l'URL). */
export function FilterTabs({ items, label }: { items: { href: string; label: string; count?: number; active: boolean }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          aria-current={it.active ? "true" : undefined}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1 ring-inset transition-colors",
            it.active ? "bg-ink text-white ring-ink" : "bg-white text-ink-2 ring-line-strong hover:text-ink",
          )}
        >
          {it.label}
          {typeof it.count === "number" ? <span className={cn("tnum text-xs", it.active ? "text-white/70" : "text-muted")}>{it.count}</span> : null}
        </Link>
      ))}
    </div>
  );
}
