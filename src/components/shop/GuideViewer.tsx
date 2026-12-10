import Link from "next/link";
import { productFormat, type Product } from "@/lib/shop";
import { buttonClass } from "@/components/ui/Button";
import { ProductCover } from "./ProductCover";

/**
 * Lecture d'un produit acheté. Vidéo : lecteur intégré (URL signée de quelques heures).
 * PDF : ouverture dans un nouvel onglet ou téléchargement, via /guides/<slug>/fichier qui
 * revérifie l'accès à chaque clic.
 */
export function GuideViewer({ product, back, videoUrl }: { product: Product; back: string; videoUrl?: string | null }) {
  const file = `/guides/${product.slug}/fichier`;
  return (
    <div className="grid gap-8">
      <Link href={back} className="hit self-start text-sm font-semibold text-brand hover:underline">← Guides et vidéos</Link>
      {product.kind === "video" ? (
        <div className="grid gap-6">
          {videoUrl ? (
            <video
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              controlsList="nodownload"
              className="aspect-video w-full rounded-[var(--radius-card)] bg-black"
            >
              Votre navigateur ne lit pas cette vidéo.
            </video>
          ) : (
            <p className="rounded-[var(--radius-card)] bg-canvas p-6 text-ink-2">La vidéo n&apos;est pas disponible pour le moment. Réessayez dans un instant.</p>
          )}
          <header>
            <p className="text-sm font-semibold text-brand">{productFormat(product)}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-ink md:text-4xl">{product.title}</h1>
            <p className="mt-3 max-w-2xl text-ink-2">{product.summary}</p>
          </header>
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-12 md:items-center">
          <ProductCover kind={product.kind} title={product.title} tone={product.tone} coverUrl={product.coverUrl} sizes="(min-width: 768px) 40vw, 100vw" size="lg" className="md:col-span-5" />
          <header className="md:col-span-7">
            <p className="text-sm font-semibold text-brand">{productFormat(product)}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-balance text-ink md:text-4xl">{product.title}</h1>
            <p className="mt-3 text-ink-2">{product.summary}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href={file} target="_blank" rel="noopener" className={buttonClass("primary", "lg")}>Lire le guide</a>
              <a href={`${file}?telecharger=1`} className={buttonClass("secondary", "lg")}>Télécharger le PDF</a>
            </div>
          </header>
        </div>
      )}
      {product.contents.length ? (
        <section aria-labelledby="sommaire" className="max-w-2xl">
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
  );
}
