"use client";
import { useState } from "react";

export function ShareLink({ label, copiedLabel }: { label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          const url = new URL(window.location.href);
          url.search = "";
          await navigator.clipboard.writeText(url.toString());
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2400);
        } catch {
          /* presse-papiers indisponible */
        }
      }}
      className="inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-ink ring-1 ring-inset ring-line-strong hover:bg-surface"
    >
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14"><path d="M5.5 8.5 8.5 5.5M6 3.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M8 10.5l-1 1a2.8 2.8 0 0 1-4-4l1-1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
