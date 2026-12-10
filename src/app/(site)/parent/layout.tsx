import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { privateMetadata } from "@/lib/seo";
import { SpaceNav } from "@/components/space/SpaceNav";

/** Espace privé : jamais indexé (en plus de l'en-tête X-Robots-Tag posé par le proxy). */
export const metadata: Metadata = privateMetadata;

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  await requireUser(["parent"], "/parent");
  return (
    <>
      <SpaceNav
        label="Espace parent"
        items={[
          { href: "/parent", label: "Accueil", icon: "home", exact: true },
          { href: "/parent/cours", label: "Cours et demandes", short: "Cours", icon: "courses" },
          { href: "/parent/enfants", label: "Enfants", icon: "children" },
          { href: "/parent/credits", label: "Crédits", icon: "credits" },
          { href: "/parent/guides", label: "Guides et vidéos", short: "Guides", icon: "book" },
          { href: "/parent/cadeaux", label: "Cadeaux et parrainage", short: "Cadeaux", icon: "gift", tabBar: false },
        ]}
      />
      <div className="container-page pt-8 pb-20 md:pt-10">{children}</div>
    </>
  );
}
