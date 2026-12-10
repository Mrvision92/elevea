"use client";
import { useEffect } from "react";

/**
 * Service worker minimal (production) : page « hors ligne » quand le réseau manque.
 * Il ne met aucune page en cache : les espaces privés restent toujours à jour.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
