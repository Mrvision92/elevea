import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { privateMetadata } from "@/lib/seo";
import { SpaceNav } from "@/components/space/SpaceNav";

/** Espace privé : jamais indexé (en plus de l'en-tête X-Robots-Tag posé par le proxy). */
export const metadata: Metadata = privateMetadata;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser(["admin"], "/admin");
  return (
    <>
      <SpaceNav
        label="Administration"
        items={[
          { href: "/admin", label: "Vue d'ensemble", exact: true },
          { href: "/admin/professeurs", label: "Professeurs" },
          { href: "/admin/cours", label: "Cours" },
          { href: "/admin/paiements", label: "Paiements" },
          { href: "/admin/boutique", label: "Boutique" },
          { href: "/admin/avis", label: "Avis" },
          { href: "/admin/suivi", label: "Signalements" },
          { href: "/admin/emails", label: "E-mails" },
          { href: "/admin/journal", label: "Journal" },
        ]}
      />
      <div className="container-page pt-8 pb-20 md:pt-10">{children}</div>
    </>
  );
}
