"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { m } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * Interaction signature : un aperçu de séance de 15 à 20 secondes, sans
 * caméra, pilotable au clavier. L'élève choisit la prochaine opération.
 */
const STEP_DURATIONS = [2600, 3800, 2800]; // intro, division, résultat — puis question
type Step = 0 | 1 | 2 | 3 | 4;

const REDUCED = "(prefers-reduced-motion: reduce)";
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

export function DemoLessonTrigger({ className, label = m.home.secondaryCta }: { className?: string; label?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const openDialog = () => {
    dialogRef.current?.showModal();
    setOpen(true);
  };
  const close = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onClose = () => {
      setOpen(false);
      // Restitue le focus au déclencheur.
      triggerRef.current?.focus();
    };
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  return (
    <>
      <button ref={triggerRef} type="button" onClick={openDialog} className={className} aria-haspopup="dialog">
        <span aria-hidden className="inline-flex size-7 items-center justify-center rounded-full bg-brand-soft text-brand">
          <svg width="10" height="12" viewBox="0 0 10 12"><path d="M1 1.2v9.6c0 .5.5.8.9.5l7.4-4.8a.6.6 0 0 0 0-1L1.9.7C1.5.4 1 .7 1 1.2Z" fill="currentColor" /></svg>
        </span>
        {label}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="demo-lesson-title"
        aria-describedby="demo-lesson-intro"
        className="m-auto w-[min(760px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-auto rounded-[28px] bg-white p-0 text-ink shadow-[var(--shadow-pop)] appear backdrop:backdrop-blur-[2px]"
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
      >
        {open ? <DemoLesson onClose={close} /> : null}
      </dialog>
    </>
  );
}

function DemoLesson({ onClose }: { onClose: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [stepState, setStep] = useState<Step>(0);
  const [playingState, setPlaying] = useState(true);
  const [choice, setChoice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // État final immédiat si l'utilisateur a demandé moins de mouvement.
  const step: Step = reduced && stepState < 3 ? 3 : stepState;
  const playing = reduced ? false : playingState;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!playing || step >= 3) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) as Step), STEP_DURATIONS[step]);
    return () => window.clearTimeout(t);
  }, [playing, step]);

  const restart = () => {
    setChoice(null);
    setStep(reduced ? 3 : 0);
    setPlaying(!reduced);
  };

  const answer = (id: string) => {
    setChoice(id);
    const ok = m.demoLesson.choices.find((c) => c.id === id)?.correct;
    if (ok) setStep(4);
  };

  const wrong = choice && step === 3;
  const progress = step >= 3 ? 100 : Math.round(((step + 0.5) / 3) * 100);

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-4 px-5 pt-5 md:px-7 md:pt-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-ink">
            {m.demoLesson.badge} · {m.common.illustrative}
          </span>
          <h2 id="demo-lesson-title" ref={headingRef} tabIndex={-1} className="mt-2 text-xl font-semibold outline-none md:text-2xl">
            {m.demoLesson.title}
          </h2>
          <p id="demo-lesson-intro" className="mt-1 text-sm text-muted">
            {m.demoLesson.intro}
          </p>
        </div>
        <button type="button" onClick={onClose} className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-surface">
          <span className="sr-only">{m.demoLesson.close}</span>
          <svg aria-hidden width="18" height="18" viewBox="0 0 18 18"><path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>

      <div className="px-3 pt-4 md:px-5">
        <div className="board-paper overflow-hidden rounded-[20px] ring-1 ring-line">
          <LessonBoard step={step} />
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface" aria-hidden>
          <div className="h-full rounded-full bg-brand transition-[width] duration-700 ease-out" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Narration accessible */}
      <p className="sr-only" aria-live="polite">
        {step === 0 && "Au tableau : 2 fois parenthèse x plus 3, égale 14."}
        {step === 1 && m.demoLesson.stepDivide}
        {step === 2 && "On obtient : x plus 3 égale 7."}
        {step === 3 && m.demoLesson.question}
        {step === 4 && `x égale 4. ${m.demoLesson.check}`}
      </p>

      <div className="px-5 pt-4 pb-5 md:px-7 md:pb-7">
        <p className="min-h-6 text-[0.9375rem] font-medium text-ink" aria-hidden>
          {step === 0 && "Au tableau : 2(x + 3) = 14"}
          {step === 1 && m.demoLesson.stepDivide}
          {step === 2 && "Il reste : x + 3 = 7"}
          {step >= 3 && m.demoLesson.question}
        </p>

        {step >= 3 ? (
          <fieldset className="mt-3">
            <legend className="sr-only">{m.demoLesson.question}</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {m.demoLesson.choices.map((c) => {
                const selected = choice === c.id;
                const isCorrect = selected && c.correct;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={step === 4}
                    onClick={() => answer(c.id)}
                    className={cn(
                      "min-h-12 rounded-2xl px-4 py-3 text-left text-[0.9375rem] font-medium ring-1 ring-inset transition-colors",
                      isCorrect
                        ? "bg-success-soft text-success ring-success/40"
                        : selected
                          ? "bg-warning-soft text-ink ring-warning/40"
                          : "bg-white text-ink ring-line-strong hover:bg-surface",
                      step === 4 && !isCorrect && "opacity-50",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            <div aria-live="polite" className="mt-3 min-h-6 text-[0.9375rem]">
              {wrong ? <p className="text-ink-2">{m.demoLesson.feedback[choice!]}</p> : null}
              {step === 4 ? (
                <p className="text-ink-2">
                  <span className="font-semibold text-success">{m.demoLesson.feedback.minus3}</span> {m.demoLesson.check}
                </p>
              ) : null}
            </div>
          </fieldset>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {step < 3 ? (
              <>
                <button type="button" onClick={() => setPlaying((p) => !p)} className="h-10 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-line-strong hover:bg-surface">
                  {playing ? m.demoLesson.pause : m.demoLesson.resume}
                </button>
                <button type="button" onClick={() => setStep((s) => Math.min(3, s + 1) as Step)} className="h-10 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-line-strong hover:bg-surface">
                  {m.demoLesson.next}
                </button>
              </>
            ) : null}
            <button type="button" onClick={restart} className="h-10 rounded-full px-4 text-sm font-semibold text-ink-2 hover:bg-surface">
              {m.demoLesson.replay}
            </button>
          </div>
          <Link href="/professeurs?cote=fr&matiere=fr-s-mathematiques" className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-[0.9375rem] font-semibold text-white hover:bg-brand-ink">
            {m.demoLesson.seeSlots}
          </Link>
        </div>
      </div>
    </div>
  );
}

function LessonBoard({ step }: { step: Step }) {
  return (
    <svg viewBox="0 0 640 330" className="block h-auto w-full" aria-hidden>
      <g fontFamily="var(--font-sans)" fontSize="50" fontWeight="500" fill="#130F18" className="tnum">
        <text x="330" y="80" textAnchor="end">2(x + 3)</text>
        <text x="356" y="80" textAnchor="middle">=</text>
        <text x="382" y="80">14</text>
      </g>

      {step >= 1 ? (
        <g key="divide">
          <g fill="none" stroke="#6D2CDF" strokeWidth="3.5" strokeLinecap="round">
            <path className="stroke-draw" style={{ ["--len" as string]: 220, ["--dur" as string]: "1000ms" }} d="M128 98 C 180 110, 270 106, 330 96" />
            <path className="stroke-draw" style={{ ["--len" as string]: 90, ["--dur" as string]: "700ms", ["--delay" as string]: "700ms" }} d="M380 97 C 400 106, 426 104, 446 96" />
          </g>
          <g fontFamily="var(--font-sans)" fontSize="22" fontWeight="600" fill="#6D2CDF" className="appear" style={{ animationDelay: "900ms" }}>
            <text x="212" y="132">÷ 2</text>
            <text x="396" y="132">÷ 2</text>
          </g>
        </g>
      ) : null}

      {step >= 2 ? (
        <g fontFamily="var(--font-sans)" fontSize="50" fontWeight="500" fill="#130F18" className="tnum appear" key="result">
          <text x="330" y="196" textAnchor="end">x + 3</text>
          <text x="356" y="196" textAnchor="middle">=</text>
          <text x="382" y="196">7</text>
        </g>
      ) : null}

      {step === 3 ? (
        <g fontFamily="var(--font-sans)" fontSize="40" fill="#8A9099" key="ask">
          <text x="330" y="290" textAnchor="end">x</text>
          <text x="356" y="290" textAnchor="middle">=</text>
          <rect x="374" y="258" width="44" height="42" rx="9" fill="none" stroke="#6D2CDF" strokeWidth="2" strokeDasharray="5 5" />
          <text x="396" y="290" textAnchor="middle" fill="#6D2CDF">?</text>
        </g>
      ) : null}

      {step === 4 ? (
        <g key="solved">
          <g fontFamily="var(--font-sans)" fontSize="22" fontWeight="600" fill="#6D2CDF" className="appear">
            <text x="216" y="232">− 3</text>
            <text x="394" y="232">− 3</text>
          </g>
          <g fontFamily="var(--font-sans)" fontSize="50" fontWeight="600" fill="#130F18" className="tnum appear" style={{ animationDelay: "250ms" }}>
            <text x="330" y="296" textAnchor="end">x</text>
            <text x="356" y="296" textAnchor="middle">=</text>
            <text x="382" y="296">4</text>
          </g>
          <ellipse className="stroke-draw" style={{ ["--len" as string]: 300, ["--dur" as string]: "900ms", ["--delay" as string]: "450ms" }} cx="356" cy="280" rx="74" ry="34" fill="none" stroke="#6D2CDF" strokeWidth="3.5" />
        </g>
      ) : null}
    </svg>
  );
}
