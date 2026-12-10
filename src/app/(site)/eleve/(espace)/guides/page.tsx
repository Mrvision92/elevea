import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getLibrary, getProducts } from "@/lib/shop";
import { PageHeader } from "@/components/space/PageHeader";
import { Library } from "@/components/shop/Library";

export const metadata: Metadata = { title: "Guides et vidéos" };

export default async function StudentGuidesPage() {
  const user = await requireUser(["student"], "/eleve/guides");
  const [items, catalog] = await Promise.all([getLibrary(user), getProducts()]);
  const owned = new Set(items.map((p) => p.id));
  return (
    <div className="grid gap-8">
      <PageHeader title="Guides et vidéos" lead="Les guides et vidéos achetés par ton parent, à lire ou regarder quand tu veux." />
      <Library items={items} others={catalog.filter((p) => !owned.has(p.id))} base="/eleve/guides" student />
    </div>
  );
}
