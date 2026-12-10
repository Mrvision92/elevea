import Link from "next/link";
import { providers } from "@/lib/env";

/** Bandeau explicite du mode démo : données fictives et intégrations simulées. */
export function DemoBanner() {
  if (!providers.demoMode) return null;
  const parts = ["Données fictives"];
  parts.push(providers.payments === "demo" ? "paiement simulé" : "Stripe en mode test");
  parts.push("cours sur Teams (lien de démo)");
  return (
    <div className="bg-ink text-white">
      <div className="container-page flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 text-[0.8125rem]">
        <p>
          <span className="mr-2 rounded-full bg-white/15 px-2 py-0.5 font-semibold">Mode démo</span>
          <span className="hidden sm:inline">{parts.join(" · ")}</span>
          <span className="sm:hidden">{parts[0]}</span>
        </p>
        <Link href="/demo" className="font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">
          <span className="hidden sm:inline">Accès de démonstration</span>
          <span className="sm:hidden">Accès démo</span>
        </Link>
      </div>
    </div>
  );
}
