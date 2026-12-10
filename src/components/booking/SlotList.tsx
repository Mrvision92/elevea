import Link from "next/link";
import type { Reference, Slot } from "@/lib/catalog";
import { capFirst, formatDayLong, formatTime, localYmd } from "@/lib/format";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { Clover } from "@/components/ui/Clover";
import { cn } from "@/lib/cn";

/** Créneaux regroupés par jour (heure de Bruxelles), avec l'état du groupe. */
export function SlotList({
  slots,
  reference,
  subjectSlug,
  limitDays,
  compact = false,
}: {
  slots: Slot[];
  reference: Reference;
  subjectSlug?: string;
  limitDays?: number;
  compact?: boolean;
}) {
  const days = new Map<string, Slot[]>();
  for (const s of slots) {
    const k = localYmd(s.startsAt);
    days.set(k, [...(days.get(k) ?? []), s]);
  }
  const entries = [...days.entries()].slice(0, limitDays ?? days.size);

  return (
    <ol className="space-y-5">
      {entries.map(([day, list]) => (
        <li key={day}>
          <h3 className="text-sm font-semibold text-muted">{capFirst(formatDayLong(list[0]!.startsAt))}</h3>
          <ul className="mt-2 grid gap-2">
            {list.map((s) => {
              const subject = s.subjectId ? reference.subjectById.get(s.subjectId) : null;
              const level = s.levelId ? reference.levelById.get(s.levelId) : null;
              const href = `/demande/${s.id}${subjectSlug && !subject ? `?matiere=${subjectSlug}` : ""}`;
              return (
                <li key={s.id}>
                  <Link
                    href={href}
                    className={cn(
                      "press group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 rounded-[20px] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgb(29_29_31/0.05)] ring-1 ring-black/[0.06] transition-shadow hover:shadow-[var(--shadow-soft)] hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-brand",
                      s.status === "forming" && "bg-[linear-gradient(120deg,#f5f0ff,#faf4ff)] ring-brand-line",
                    )}
                  >
                    <span className="w-14 font-display text-lg leading-tight font-semibold text-ink tnum">
                      {formatTime(s.startsAt)}
                      <span className="block font-sans text-xs font-medium text-muted">→ {formatTime(s.endsAt)}</span>
                    </span>
                    <span className="min-w-0 text-sm">
                      {subject && level ? (
                        <>
                          <span className="block truncate font-semibold text-ink">
                            {subject.name} · {level.label}
                          </span>
                          {!compact ? <GroupMeter accepted={s.accepted} pending={s.pending} capacity={s.capacity} size={18} className="mt-1" /> : null}
                        </>
                      ) : (
                        <>
                          <span className="flex items-center gap-1.5 font-semibold text-ink">
                            <Clover size={16} accepted={0} />
                            Créneau libre
                          </span>
                          <span className="mt-0.5 block text-ink-2">Vous lancez le groupe</span>
                        </>
                      )}
                    </span>
                    <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-soft text-lg text-brand transition-[background-color,color,transform] duration-200 ease-[var(--ease-spring)] group-hover:translate-x-0.5 group-hover:bg-brand group-hover:text-white">
                      <span className="sr-only">Demander</span>
                      <span aria-hidden>→</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
