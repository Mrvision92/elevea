import Link from "next/link";
import type { LibraryItem, Product } from "@/lib/shop";
import { buttonClass } from "@/components/ui/Button";
import { ProductCard } from "./ProductCard";

/** Bibliothèque de la famille (parent ou élève), puis le reste du catalogue. */
export function Library({ items, others, base, student }: { items: LibraryItem[]; others: Product[]; base: string; student?: boolean }) {
  return (
    <div className="grid gap-12">
      {items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {items.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} href={`${base}/${p.slug}`} owned />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-start gap-4 rounded-[var(--radius-card)] bg-canvas p-6 md:p-8">
          <p className="text-lg font-semibold text-ink">Aucun guide pour l&apos;instant</p>
          <p className="max-w-xl text-ink-2">
            {student
              ? "Quand ton parent achète un guide ou une vidéo, il apparaît ici."
              : "Les guides et vidéos que vous achetez apparaissent ici, et dans l'espace de vos enfants qui ont un accès élève."}
          </p>
          <Link href="/boutique" className={buttonClass("primary", "md")}>Voir les guides et vidéos</Link>
        </div>
      )}
      {others.length && items.length ? (
        <section aria-labelledby="decouvrir">
          <h2 id="decouvrir" className="text-xl font-semibold text-ink">À découvrir</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {others.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} href={`/boutique/${p.slug}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
