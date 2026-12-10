import type { Metadata } from "next";
import { connection } from "next/server";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { DemoBanner } from "@/components/site/DemoBanner";
import { NotFoundContent } from "@/components/site/NotFoundContent";

export const metadata: Metadata = { title: "Page introuvable" };

/**
 * 404 des URL inconnues (et des notFound() hors du groupe (site), ex. /classe).
 * Rendue à la demande, pas pré-générée : la Content-Security-Policy porte un nonce
 * par requête, qu'une page statique ne peut pas avoir. Sans cela, ses scripts
 * seraient bloqués en production. Next ajoute lui-même <meta name="robots" content="noindex">.
 */
export default async function NotFound() {
  await connection();
  return (
    <>
      <DemoBanner />
      <Header />
      <main id="contenu" className="flex-1">
        <NotFoundContent />
      </main>
      <Footer />
    </>
  );
}
