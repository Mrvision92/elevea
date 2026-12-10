"use client";
import { usePathname, useRouter } from "next/navigation";

/**
 * Bouton retour, visible seulement quand Elevea est ouvert depuis l'écran d'accueil
 * (mode web app) : il n'y a alors plus de barre ni de bouton retour du navigateur.
 */
export function AppBack() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === "/") return null;
  return (
    <button
      type="button"
      aria-label="Retour"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="-ml-2 hidden size-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-black/5 standalone:inline-flex"
    >
      <svg aria-hidden viewBox="0 0 20 20" className="size-5">
        <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
