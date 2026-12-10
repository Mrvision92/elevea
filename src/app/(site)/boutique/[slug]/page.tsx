import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { getLibrary, getProductBySlug, getProducts, productFormat } from "@/lib/shop";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProductCover } from "@/components/shop/ProductCover";
import { ProductCard } from "@/components/shop/ProductCard";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { BuyProduct } from "../BuyProduct";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return { title: "Produit introuvable", robots: { index: false } };
  return pageMetadata({ title: p.title, description: p.summary, path: `/boutique/${p.slug}` });
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const [product, user, all] = await Promise.all([getProductBySlug(slug), getCurrentUser(), getProducts()]);
  if (!product) notFound();
  const owned = user ? (await getLibrary(user)).some((p) => p.id === product.id) : false;
  const others = all.filter((p) => p.id !== product.id).slice(0, 3);
  const price = formatPrice(product.priceCents);
  const what = product.kind === "video" ? "la vidéo" : "le guide";
  const space = user?.role === "student" ? "/eleve/guides" : "/parent/guides";

  return (
    <div className="container-page pt-8 pb-8 md:pt-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: product.summary,
          url: `${siteUrl}/boutique/${product.slug}`,
          category: product.kind === "video" ? "Vidéo éducative" : "Guide PDF",
          offers: { "@type": "Offer", price: (product.priceCents / 100).toFixed(2), priceCurrency: "EUR", availability: "https://schema.org/InStock" },
        }}
      />
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/boutique" className="hover:text-ink">Guides et vidéos</Link>
      </nav>

      <div className="mt-6 grid gap-10 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-5">
          <ProductCover
            kind={product.kind}
            title={product.title}
            tone={product.tone}
            coverUrl={product.coverUrl}
            priority
            sizes="(min-width: 768px) 40vw, 100vw"
            alt={product.kind === "video" ? `Aperçu de la vidéo « ${product.title} »` : `Aperçu des pages du guide « ${product.title} »`}
            size="lg"
            className="md:sticky md:top-24"
          />
        </div>
        <div className="md:col-span-7">
          <p className="text-sm font-semibold text-brand">
            {productFormat(product)}
            {product.audience ? <span className="font-normal text-muted"> · {product.audience}</span> : null}
          </p>
          <h1 className="mt-2 text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-ink md:text-[2.75rem]">{product.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-pretty text-ink-2">{product.summary}</p>

          <div className="mt-8 grid gap-4 rounded-[var(--radius-card)] bg-canvas p-5 md:p-6">
            {sp.annule ? <Notice tone="info" role="status">Paiement annulé : rien n&apos;a été débité.</Notice> : null}
            {owned ? (
              <>
                <p className="font-semibold text-success">Votre famille a déjà {what}.</p>
                <Link href={`${space}/${product.slug}`} className={buttonClass("primary", "lg", "w-full sm:w-auto sm:self-start")}>
                  {product.kind === "video" ? "Regarder" : "Ouvrir le guide"}
                </Link>
              </>
            ) : (
              <>
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-[2.5rem] leading-none font-bold tracking-[-0.03em] text-ink tnum">{price}</span>
                  <span className="text-sm text-muted">paiement unique, TVAC</span>
                </p>
                {user?.role === "parent" ? (
                  <BuyProduct productId={product.id} label={`Acheter · ${price}`} />
                ) : user?.role === "student" ? (
                  <p className="text-ink-2">C&apos;est ton parent qui achète, depuis son espace. Une fois acheté, {what} apparaît aussi dans le tien.</p>
                ) : user ? (
                  <p className="text-ink-2">Les achats se font depuis un compte parent.</p>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Link href={`/connexion?next=${encodeURIComponent(`/boutique/${product.slug}`)}`} className={buttonClass("primary", "lg")}>Acheter · {price}</Link>
                    <Link href={`/inscription?next=${encodeURIComponent(`/boutique/${product.slug}`)}`} className={buttonClass("secondary", "lg")}>Créer un compte</Link>
                  </div>
                )}
                <p className="text-sm text-muted">
                  Visa, Bancontact ou PayPal. Accès immédiat dans l&apos;espace parent et dans celui de chaque enfant qui a un accès élève.
                </p>
              </>
            )}
          </div>

          {product.description ? (
            <div className="mt-10 grid gap-4 text-ink-2">
              {product.description.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="leading-relaxed text-pretty">{para}</p>
              ))}
            </div>
          ) : null}
          {product.contents.length ? (
            <section aria-labelledby="sommaire" className="mt-10">
              <h2 id="sommaire" className="text-xl font-semibold text-ink">{product.kind === "video" ? "Dans la vidéo" : "Au sommaire"}</h2>
              <ol className="mt-4 divide-y divide-black/[0.06] border-y border-black/[0.06]">
                {product.contents.map((c, i) => (
                  <li key={c} className="flex gap-4 py-3 text-ink">
                    <span className="w-6 shrink-0 text-right font-semibold text-muted tnum">{i + 1}</span>
                    {c}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </div>

      {others.length ? (
        <section aria-labelledby="aussi" className="mt-20">
          <h2 id="aussi" className="text-2xl font-bold tracking-[-0.02em] text-ink">À voir aussi</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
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
