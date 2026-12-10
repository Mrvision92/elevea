"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

export function MobileMenu({ items, account, labels }: { items: Item[]; account: Item; labels: { menu: string; close: string } }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="press inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-black/5"
      >
        <span className="sr-only">{open ? labels.close : labels.menu}</span>
        <svg aria-hidden width="20" height="20" viewBox="0 0 20 20">
          {open ? (
            <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          ) : (
            <path d="M3 7h14M3 13h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          )}
        </svg>
      </button>
      <div id={id} hidden={!open} className="appear absolute inset-x-3 top-[calc(100%+8px)] rounded-[28px] bg-white/95 p-2 shadow-[var(--shadow-pop)] ring-1 ring-black/5 backdrop-blur-xl">
        <nav aria-label="Menu principal" className="flex flex-col">
          {items.map((it) => (
            <Link key={it.href} href={it.href} className="rounded-[20px] px-4 py-3.5 font-display text-[1.375rem] font-semibold tracking-[-0.02em] text-ink hover:bg-canvas">
              {it.label}
            </Link>
          ))}
          <Link href={account.href} className="mt-1 rounded-[20px] px-4 py-3.5 font-display text-[1.375rem] font-semibold tracking-[-0.02em] text-brand hover:bg-canvas">
            {account.label}
          </Link>
        </nav>
      </div>
    </div>
  );
}
