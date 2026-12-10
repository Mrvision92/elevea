"use client";
import { useEffect, useRef, useState } from "react";
import { Clover } from "@/components/ui/Clover";
import { cn } from "@/lib/cn";

export type HowStep = { title: string; body: string; state: string };

/**
 * « Comment ça marche » : sur grand écran, le trèfle reste épinglé et se remplit
 * d'un pétale à chaque étape lue. Sur mobile, chaque étape porte son propre trèfle.
 */
export function HowItWorks({ steps }: { steps: HowStep[] }) {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of items.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  const current = steps[active] ?? steps[0]!;

  return (
    <div className="grid gap-10 md:grid-cols-12 md:gap-8">
      <div className="hidden md:col-span-5 md:block">
        <div className="sticky top-[calc(50vh-11rem)] flex flex-col items-center">
          <Clover fluid size={260} accepted={active + 1} animate label={`${active + 1} élève${active ? "s" : ""} sur 4`} className="size-60 lg:size-64" />
          <p className="mt-10 font-display text-xl font-semibold text-ink" aria-live="polite">
            {current.state}
          </p>
          <div className="mt-4 flex gap-1.5" aria-hidden>
            {steps.map((_, i) => (
              <span key={i} className={cn("h-1.5 rounded-full transition-all duration-500 ease-[var(--ease-out-expo)]", i === active ? "w-6 bg-brand" : "w-1.5 bg-line-strong")} />
            ))}
          </div>
        </div>
      </div>
      <ol className="md:col-span-6 md:col-start-7">
        {steps.map((s, i) => (
          <li
            key={s.title}
            ref={(el) => {
              items.current[i] = el;
            }}
            data-index={i}
            className={cn(
              "flex flex-col justify-center border-t border-black/[0.06] py-8 first:border-t-0 md:min-h-[58vh] md:border-t-0 md:py-0",
              "transition-opacity duration-500 ease-[var(--ease-out-expo)]",
              i === active ? "md:opacity-100" : "md:opacity-25",
            )}
          >
            <div className="flex items-center gap-3">
              <Clover size={36} accepted={i + 1} className="md:hidden" />
              <span className="text-sm font-semibold text-brand tnum">Étape {i + 1}</span>
            </div>
            <h3 className="mt-3 font-display text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] text-ink md:text-[2.75rem]">{s.title}</h3>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-2">{s.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
