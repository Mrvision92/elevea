import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getCurrentUser } from "@/lib/auth";
import { getLibrary, getProducts } from "@/lib/shop";
import { Reveal } from "@/components/motion/Reveal";
import { ProductCard } from "@/components/shop/ProductCard";

export const metadata: Metadata = pageMetadata({
  title: "Guides et vidéos pour réviser et s'organiser",
  description:
    "Guides PDF et vidéos pour préparer les examens, s'organiser et réviser, du primaire au secondaire. Achetés une fois, ils restent dans l'espace du parent et de l'élève.",
  path: "/boutique",
});

export default async function ShopPage() {
  const [products, user] = await Promise.all([getProducts(), getCurrentUser()]);
  const owned = new Set(user ? (await getLibrary(user)).map((p) => p.id) : []);
  const pdf = products.filter((p) => p.kind === "pdf");
  const video = products.filter((p) => p.kind === "video");

  return (
    <div className="container-page pt-12 pb-8 md:pt-20">
      <Reveal className="max-w-3xl">
        <h1 className="text-[2.5rem] leading-[1.04] font-bold tracking-[-0.035em] text-balance text-ink md:text-[3.5rem]">Guides et vidéos</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-ink-2 md:text-xl">
          Pour s&apos;organiser, réviser et préparer les examens. Achetés une fois par le parent, ils restent dans son espace et dans celui de ses enfants.
        </p>
      </Reveal>

      {products.length === 0 ? (
        <p className="mt-12 text-ink-2">Les premiers guides arrivent bientôt.</p>
      ) : (
        [
          { id: "guides", title: "Guides PDF", list: pdf },
          { id: "videos", title: "Vidéos", list: video },
        ]
          .filter((g) => g.list.length)
          .map((g) => (
            <section key={g.id} aria-labelledby={g.id} className="mt-14 md:mt-20">
              <h2 id={g.id} className="text-2xl font-bold tracking-[-0.02em] text-ink md:text-[1.75rem]">{g.title}</h2>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
                {g.list.map((p, i) => (
                  <Reveal as="li" key={p.id} delay={i * 80}>
                    <ProductCard product={p} href={`/boutique/${p.slug}`} owned={owned.has(p.id)} />
                  </Reveal>
                ))}
              </ul>
            </section>
          ))
      )}
      <p className="mt-12 text-sm text-muted">Paiement unique par Visa, Mastercard, Bancontact ou PayPal · sans abonnement · accès depuis l&apos;espace parent et élève</p>
    </div>
  );
}
