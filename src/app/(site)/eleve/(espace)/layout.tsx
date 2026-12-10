import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { privateMetadata } from "@/lib/seo";
import { SpaceNav } from "@/components/space/SpaceNav";

/** Espace privé : jamais indexé (en plus de l'en-tête X-Robots-Tag posé par le proxy). */
export const metadata: Metadata = privateMetadata;

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireUser(["student"], "/eleve");
  return (
    <>
      <SpaceNav
        label="Espace élève"
        items={[
          { href: "/eleve", label: "Mes cours", icon: "courses", exact: true },
          { href: "/professeurs", label: "Trouver un prof", icon: "search" },
          { href: "/eleve/comptes-rendus", label: "Comptes rendus", short: "Bilans", icon: "reports" },
          { href: "/eleve/guides", label: "Guides et vidéos", short: "Guides", icon: "book" },
        ]}
      />
      <div className="container-page pt-8 pb-20 md:pt-10">{children}</div>
    </>
  );
}
