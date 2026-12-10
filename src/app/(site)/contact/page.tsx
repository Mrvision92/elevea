import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { brand } from "@/config/brand";
import { LegalPage } from "@/components/site/LegalPage";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = pageMetadata({
  title: "Contacter l'équipe",
  description:
    "Choisir un cours, signaler un problème pendant un cours, poser une question sur un paiement, un remboursement ou vos données : comment joindre l'équipe Elevea.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <LegalPage title="Contact" updated="9 décembre 2026">
      <p>
        Pour choisir un cours, le plus rapide est le formulaire <Link href="/orientation" className="font-semibold text-brand underline">Demander conseil</Link> : l&apos;équipe répond sous 48 heures ouvrables.
      </p>
      <p>
        Pendant un cours, utilisez « Signaler un problème » dans la salle de cours : le signalement arrive directement à l&apos;équipe.
      </p>
      <p>
        Pour toute autre question (paiement, remboursement, données personnelles) : <span className="font-semibold text-ink">{brand.contactEmail ? <Email value={brand.contactEmail} /> : "adresse de contact à compléter par l'éditeur"}</span>.
      </p>
    </LegalPage>
  );
}
