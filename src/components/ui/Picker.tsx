"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export type PickerOption = { value: string; label: string; meta?: string; group?: string; disabled?: boolean };

type Props = {
  id: string;
  name?: string;
  label: ReactNode;
  hint?: ReactNode;
  options: PickerOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  form?: string;
  className?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Champ de recherche en tête de liste ; par défaut dès 8 choix. */
  searchable?: boolean;
  /** Libellé lu par les lecteurs d'écran mais masqué à l'écran. */
  hideLabel?: boolean;
  /**
   * Liste liée à un autre champ du formulaire : seuls les groupes associés à sa valeur
   * restent visibles (ex. matières de l'enseignement choisi). Les options sans groupe restent.
   */
  linkedTo?: { name: string; initial: string; groups: Record<string, string> };
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

type Place = { top: number; left: number; width: number; maxHeight: number; up: boolean };

/**
 * Liste déroulante maison : même rendu sur tous les navigateurs, recherche, groupes,
 * coche sur le choix courant et feuille en bas d'écran sur mobile. La valeur part dans un
 * champ caché (formulaires classiques et actions serveur), avec un événement « change »
 * qui remonte au formulaire comme pour un <select>.
 */
export function Picker({ id, name, label, hint, options, value, defaultValue, onValueChange, required, disabled, form, className, invalid, describedBy, searchable, hideLabel, linkedTo }: Props) {
  const initial = defaultValue ?? options.find((o) => !o.disabled)?.value ?? "";
  const [inner, setInner] = useState(initial);
  const current = value ?? inner;
  const selected = options.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [needsValue, setNeedsValue] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const [linked, setLinked] = useState(linkedTo?.initial ?? "");
  const allowed = useCallback(
    (o: PickerOption, link = linked) => !linkedTo || !o.group || !linkedTo.groups[link] || o.group.startsWith(linkedTo.groups[link]),
    [linked, linkedTo],
  );

  const withSearch = searchable ?? options.length > 7;
  const listId = `${id}-liste`;
  const optId = (v: string) => `${id}-opt-${options.findIndex((o) => o.value === v)}`;

  const visible = useMemo(() => {
    const q = norm(query);
    // Champ obligatoire : l'option vide (« Choisir… ») n'est pas un choix.
    const pool = options.filter((o) => allowed(o) && !(required && o.value === ""));
    if (!q) return pool;
    return pool.filter((o) => norm(`${o.label} ${o.meta ?? ""} ${o.group ?? ""}`).includes(q));
  }, [options, query, required, allowed]);
  const choosable = useMemo(() => visible.filter((o) => !o.disabled), [visible]);
  // L'option active reste toujours dans la liste filtrée.
  const act = active && choosable.some((o) => o.value === active) ? active : (choosable[0]?.value ?? null);

  // Groupes consécutifs, dans l'ordre d'origine.
  const sections = useMemo(() => {
    const out: { group?: string; items: PickerOption[] }[] = [];
    for (const o of visible) {
      const last = out[out.length - 1];
      if (last && last.group === o.group) last.items.push(o);
      else out.push({ group: o.group, items: [o] });
    }
    return out;
  }, [visible]);

  const measure = useCallback(() => {
    const t = triggerRef.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(r.width, 260), 440, vw - 16);
    const left = Math.min(Math.max(8, r.left), vw - width - 8);
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 280 && above > below;
    setPlace({ top: up ? r.top - 8 : r.bottom + 8, left, width, maxHeight: Math.min(420, up ? above : below), up });
  }, []);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setQuery("");
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const openPanel = useCallback(
    (startQuery = "") => {
      if (disabled) return;
      setSheet(window.matchMedia("(max-width: 639px)").matches);
      measure();
      setQuery(startQuery);
      setActive(current && options.some((o) => o.value === current && !o.disabled) ? current : (options.find((o) => !o.disabled)?.value ?? null));
      setOpen(true);
    },
    [current, disabled, measure, options],
  );

  const choose = (v: string) => {
    if (value === undefined) setInner(v);
    setNeedsValue(false);
    close();
    if (v === current) return;
    onValueChange?.(v);
    const input = valueRef.current;
    if (input) {
      input.value = v;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };

  // Focus à l'ouverture : la recherche sur ordinateur, la liste sur mobile (pas de clavier surgissant).
  useLayoutEffect(() => {
    if (!open) return;
    const target = withSearch && !sheet ? searchRef.current : listRef.current;
    target?.focus({ preventScroll: true });
    if (active) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Suivre le champ au défilement, fermer au clic extérieur, bloquer le fond sous la feuille.
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const outside = (e: PointerEvent) => {
      const n = e.target as Node;
      if (!panelRef.current?.contains(n) && !triggerRef.current?.contains(n)) close(false);
    };
    window.addEventListener("resize", follow);
    window.addEventListener("scroll", follow, true);
    document.addEventListener("pointerdown", outside);
    const html = document.documentElement;
    const before = html.style.overflow;
    if (sheet) html.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", follow);
      window.removeEventListener("scroll", follow, true);
      document.removeEventListener("pointerdown", outside);
      html.style.overflow = before;
    };
  }, [open, sheet, measure, close]);

  // Champ lié : suivre sa valeur ; si le choix courant n'existe plus, revenir à « Toutes ».
  useEffect(() => {
    const f = valueRef.current?.form;
    if (!f || !linkedTo) return;
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement;
      if (t.name !== linkedTo.name) return;
      setLinked(t.value);
      const cur = options.find((o) => o.value === valueRef.current?.value);
      if (cur && !allowed(cur, t.value) && value === undefined) {
        const fallback = options.find((o) => allowed(o, t.value))?.value ?? "";
        setInner(fallback);
        if (valueRef.current) valueRef.current.value = fallback;
      }
    };
    f.addEventListener("change", onChange);
    return () => f.removeEventListener("change", onChange);
  }, [linkedTo, options, allowed, value]);

  // Réinitialisation du formulaire (form.reset(), ou après une action serveur réussie).
  useEffect(() => {
    const f = valueRef.current?.form;
    if (!f || value !== undefined) return;
    const onReset = () => setInner(initial);
    f.addEventListener("reset", onReset);
    return () => f.removeEventListener("reset", onReset);
  }, [initial, value]);

  const move = (to: string | undefined) => {
    if (!to) return;
    setActive(to);
    requestAnimationFrame(() => document.getElementById(optId(to))?.scrollIntoView({ block: "nearest" }));
  };

  const onPanelKey = (e: KeyboardEvent) => {
    const i = choosable.findIndex((o) => o.value === act);
    const at = (n: number) => choosable[Math.max(0, Math.min(choosable.length - 1, n))]?.value;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(at(i + 1));
        return;
      case "ArrowUp":
        e.preventDefault();
        move(at(i - 1));
        return;
      case "PageDown":
        e.preventDefault();
        move(at(i + 8));
        return;
      case "PageUp":
        e.preventDefault();
        move(at(i - 8));
        return;
      case "Home":
        if (e.target === searchRef.current) return;
        e.preventDefault();
        move(at(0));
        return;
      case "End":
        if (e.target === searchRef.current) return;
        e.preventDefault();
        move(at(choosable.length - 1));
        return;
      case "Enter":
        e.preventDefault();
        if (act) choose(act);
        return;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      case "Tab":
        e.preventDefault();
        close();
        return;
    }
    // Sans champ de recherche : aller à l'option qui commence par les lettres tapées.
    if (e.target !== searchRef.current && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const now = e.timeStamp;
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + norm(e.key), at: now };
      move(choosable.find((o) => norm(o.label).startsWith(typed.current.text))?.value);
    }
  };

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (open) return;
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      openPanel();
    } else if (withSearch && e.key.length === 1 && /\S/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      openPanel(e.key);
    }
  };

  const isEmpty = !selected || selected.value === "";
  const showInvalid = invalid || needsValue;
  const panelLabel = typeof label === "string" ? label : undefined;

  const list = (
    <div
      ref={listRef}
      id={listId}
      role="listbox"
      tabIndex={-1}
      aria-labelledby={`${id}-label`}
      aria-activedescendant={act && (!withSearch || sheet) ? optId(act) : undefined}
      onKeyDown={withSearch && !sheet ? undefined : onPanelKey}
      className={cn("overscroll-contain overflow-y-auto focus:outline-none", sheet ? "px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" : "p-1.5")}
    >
      {sections.map((s, si) => (
        <div key={`${s.group ?? ""}-${si}`} role={s.group ? "group" : undefined} aria-labelledby={s.group ? `${id}-g-${si}` : undefined}>
          {s.group ? (
            <div
              id={`${id}-g-${si}`}
              className={cn(
                "sticky top-0 z-10 bg-white/95 px-3 pt-3 pb-1.5 text-[0.75rem] font-semibold tracking-[0.06em] text-muted uppercase backdrop-blur",
                si === 0 && !sheet && "pt-1.5",
              )}
            >
              {s.group}
            </div>
          ) : null}
          {s.items.map((o) => {
            const isSel = o.value === current;
            const isAct = o.value === act;
            return (
              <div
                key={o.value}
                id={optId(o.value)}
                role="option"
                aria-selected={isSel}
                aria-disabled={o.disabled || undefined}
                onPointerMove={() => !o.disabled && active !== o.value && setActive(o.value)}
                onClick={() => !o.disabled && choose(o.value)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl px-3 text-ink select-none",
                  sheet ? "min-h-12 text-[1.0625rem]" : "min-h-11 text-[0.9375rem]",
                  isAct && "bg-brand-soft",
                  isSel && "font-semibold text-brand-ink",
                  o.disabled && "cursor-not-allowed opacity-45",
                )}
              >
                <span className="min-w-0 flex-1 py-2.5 leading-snug">
                  {o.label}
                  {o.meta ? <> <span className={cn("ml-0.5 font-normal", isSel ? "text-brand/70" : "text-muted")}>{o.meta}</span></> : null}
                </span>
                <svg aria-hidden viewBox="0 0 16 16" className={cn("size-4 shrink-0 text-brand", !isSel && "invisible")}>
                  <path d="M3.5 8.4 6.6 11.5 12.5 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            );
          })}
        </div>
      ))}
      {visible.length === 0 ? (
        <div className="grid justify-items-start gap-2 px-3 py-5 text-[0.9375rem] text-ink-2">
          Aucun résultat pour « {query} ».
          <button type="button" onClick={() => setQuery("")} className="hit font-semibold text-brand hover:underline">
            Effacer la recherche
          </button>
        </div>
      ) : null}
    </div>
  );

  const search = withSearch ? (
    <div className={cn("relative", sheet ? "px-4 pb-2" : "border-b border-black/[0.06] p-2")}>
      <svg aria-hidden viewBox="0 0 20 20" className={cn("pointer-events-none absolute top-1/2 size-[18px] -translate-y-1/2 text-muted", sheet ? "left-7" : "left-5")}>
        <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <input
        ref={searchRef}
        type="text"
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={act ? optId(act) : undefined}
        aria-label={panelLabel ? `Rechercher : ${panelLabel}` : "Rechercher"}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder="Rechercher…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onPanelKey}
        className={cn(
          "block w-full rounded-xl bg-canvas pr-3 text-ink placeholder:text-faint focus:bg-white focus:ring-2 focus:ring-brand/25 focus:outline-none",
          sheet ? "h-12 pl-10 text-base" : "h-10 pl-9 text-[0.9375rem]",
        )}
      />
    </div>
  ) : null;

  return (
    <div className={cn("relative", className)}>
      <div id={`${id}-label`} className={cn("mb-1.5 flex items-baseline justify-between gap-3 text-sm font-semibold text-ink", hideLabel && "sr-only")}>
        <label htmlFor={id}>{label}</label>
        {hint ? <span className="text-xs font-normal text-muted">{hint}</span> : null}
      </div>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${id}-label ${id}-valeur`}
        aria-describedby={describedBy}
        onClick={() => (open ? close() : openPanel())}
        onKeyDown={onTriggerKey}
        className={cn(
          "group flex h-12 w-full items-center gap-2 rounded-[var(--radius-field)] border border-transparent bg-canvas pr-3 pl-4 text-left text-base text-ink transition-[background-color,border-color,box-shadow] duration-200 hover:bg-surface-2 focus-visible:border-brand focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand/15 focus-visible:outline-none disabled:opacity-60",
          open && "border-brand bg-white ring-4 ring-brand/15 hover:bg-white",
          showInvalid && "border-danger bg-danger-soft/50",
        )}
      >
        <span id={`${id}-valeur`} className={cn("min-w-0 flex-1 truncate", isEmpty && "text-ink-2")}>
          {selected ? selected.label : "Choisir"}
          {selected?.meta ? <> <span className="ml-0.5 text-muted">{selected.meta}</span></> : null}
        </span>
        <span aria-hidden className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-300 ease-[var(--ease-out-soft)]", open ? "rotate-180 bg-brand-soft text-brand" : "text-muted group-hover:text-ink")}>
          <svg viewBox="0 0 12 8" className="w-3">
            <path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {required ? (
        <input
          tabIndex={-1}
          aria-hidden
          required
          name={name}
          form={form}
          ref={valueRef}
          value={current}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
          onInvalid={() => setNeedsValue(true)}
          className="pointer-events-none absolute inset-x-4 bottom-0 h-px opacity-0"
        />
      ) : (
        <input type="hidden" name={name} form={form} ref={valueRef} value={current} />
      )}

      {open && place
        ? createPortal(
            sheet ? (
              <div className="fixed inset-0 z-[90]">
                <div aria-hidden className="absolute inset-0 bg-ink/40 motion-safe:animate-[fade-in_200ms_ease-out]" onClick={() => close()} />
                <div
                  ref={panelRef}
                  role="dialog"
                  aria-modal
                  aria-labelledby={`${id}-titre`}
                  className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-[28px] bg-white shadow-[0_-20px_60px_-20px_rgb(19_15_24/0.35)] motion-safe:animate-[sheet-in_320ms_var(--ease-out-expo)]"
                >
                  <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line-strong" />
                  <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-3">
                    <p id={`${id}-titre`} className="text-lg font-semibold text-ink">
                      {label}
                    </p>
                    <button type="button" onClick={() => close()} className="hit -mr-2 rounded-full px-3 py-1.5 text-[0.9375rem] font-semibold text-brand">
                      Fermer
                    </button>
                  </div>
                  {search}
                  {list}
                </div>
              </div>
            ) : (
              <div
                ref={panelRef}
                style={{ top: place.top, left: place.left, width: place.width, maxHeight: place.maxHeight }}
                className={cn(
                  "fixed z-[80] flex flex-col overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-pop)] ring-1 ring-black/[0.07]",
                  place.up ? "origin-bottom -translate-y-full motion-safe:animate-[picker-up_180ms_var(--ease-out-soft)]" : "origin-top motion-safe:animate-[picker-in_180ms_var(--ease-out-soft)]",
                )}
              >
                {search}
                {list}
              </div>
            ),
            document.body,
          )
        : null}
    </div>
  );
}
