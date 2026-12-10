"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Cloche des notifications : écoute le canal privé du compte et
 * rafraîchit la page ouverte quand une nouvelle notification arrive.
 */
export function NotificationBell({ userId, initialUnread }: { userId: string; initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const [toast, setToast] = useState<{ title: string; link: string | null } | null>(null);
  const router = useRouter();
  const timer = useRef<number | null>(null);

  const [seenInitial, setSeenInitial] = useState(initialUnread);
  if (seenInitial !== initialUnread) {
    setSeenInitial(initialUnread);
    setUnread(initialUnread);
  }

  useEffect(() => {
    const supabase = getBrowserClient();
    const channel = supabase.channel(`notif:${userId}`, { config: { private: true } });
    channel.on("broadcast", { event: "notification" }, ({ payload }) => {
      setUnread((n) => n + 1);
      setToast({ title: String(payload?.title ?? "Nouvelle notification"), link: (payload?.link as string) ?? null });
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setToast(null), 6000);
      router.refresh();
    });
    let cancelled = false;
    supabase.realtime.setAuth().then(() => {
      if (!cancelled) channel.subscribe();
    });
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [userId, router]);

  return (
    <>
      <Link
        href="/notifications"
        className="relative inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-surface"
        aria-label={unread ? `Notifications, ${unread} non lue${unread > 1 ? "s" : ""}` : "Notifications"}
      >
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10.3 20a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread ? (
          <span className="absolute top-1 right-1 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] leading-4 font-bold text-white tnum">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </Link>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
        {toast ? (
          <Link
            href={toast.link ?? "/notifications"}
            className="pointer-events-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-white shadow-[var(--shadow-pop)]"
            onClick={() => setToast(null)}
          >
            {toast.title}
          </Link>
        ) : null}
      </div>
    </>
  );
}
