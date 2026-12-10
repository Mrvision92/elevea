"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Écoute le canal public « dispo » : quand un créneau d'un des professeurs
 * affichés change (demande, acceptation, nouvelle disponibilité…), la page est
 * rafraîchie depuis le serveur. Aucune donnée privée ne transite par ce canal.
 */
export function LiveRefresh({ teacherIds, label = "Disponibilités en temps réel" }: { teacherIds: string[] | "all"; label?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"connecting" | "live" | "offline">("connecting");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const key = teacherIds === "all" ? "all" : teacherIds.join(",");

  useEffect(() => {
    const watched = key === "all" ? null : new Set(key.split(",").filter(Boolean));
    const supabase = getBrowserClient();
    const channel = supabase
      .channel("dispo")
      .on("broadcast", { event: "change" }, ({ payload }) => {
        const id = (payload as { teacher_id?: string })?.teacher_id;
        if (watched && (!id || !watched.has(id))) return;
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => router.refresh(), 400);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setState("live");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") setState("offline");
      });
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [key, router]);

  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted" aria-live="polite">
      <span
        aria-hidden
        className={
          state === "live"
            ? "relative size-2 rounded-full bg-success after:absolute after:inset-0 after:animate-ping after:rounded-full after:bg-success/60 motion-reduce:after:hidden"
            : "size-2 rounded-full bg-line-strong"
        }
      />
      {state === "live" ? label : state === "offline" ? "Mise à jour automatique indisponible : rechargez la page" : "Connexion…"}
    </span>
  );
}
