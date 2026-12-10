"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Clover } from "@/components/ui/Clover";

/** Écran d'erreur commun : message clair, nouvel essai, retour à l'accueil. */
export function ErrorState({ error, retry, home = "/" }: { error: unknown; retry: () => void; home?: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="container-page flex flex-col items-center py-20 text-center md:py-28">
      <Clover size={56} accepted={2} pending={0} />
      <h1 className="mt-6 text-[1.75rem] leading-tight font-bold tracking-[-0.02em] text-ink md:text-4xl">Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-3 max-w-md text-ink-2">La connexion a peut-être été interrompue. Réessayez : vos données n&apos;ont pas été modifiées.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button type="button" size="lg" onClick={() => retry()}>
          Réessayer
        </Button>
        <Link href={home} className={buttonClass("secondary", "lg")}>
          Retour à l&apos;accueil
        </Link>
      </div>
      {digest ? <p className="mt-8 text-xs text-muted tnum">Référence : {digest}</p> : null}
    </div>
  );
}
