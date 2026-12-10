import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { productFormat, type Product } from "@/lib/shop";
import { ProductCover } from "./ProductCover";

/** Carte d'un produit : couverture, titre, format, public et prix (ou « Dans vos guides »). */
export function ProductCard({ product, href, owned }: { product: Product; href: string; owned?: boolean }) {
  return (
    <Link href={href} className="lift group flex h-full flex-col gap-4 rounded-[var(--radius-card)] bg-white p-3 pb-5 shadow-[var(--shadow-soft)]">
      <ProductCover kind={product.kind} title={product.title} tone={product.tone} coverUrl={product.coverUrl} />
      <div className="flex flex-1 flex-col gap-1.5 px-2">
        <p className="text-sm text-muted">
          {productFormat(product)}
          {product.audience ? ` · ${product.audience}` : ""}
        </p>
        <h3 className="text-lg leading-snug font-semibold text-ink">{product.title}</h3>
        <p className="line-clamp-2 text-[0.9375rem] text-ink-2">{product.summary}</p>
        <p className="mt-auto flex items-center justify-between gap-3 pt-3">
          {owned ? <span className="text-sm font-semibold text-success">Dans vos guides</span> : <span className="text-lg font-bold text-ink tnum">{formatPrice(product.priceCents)}</span>}
          <span aria-hidden className="text-brand transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-1">→</span>
        </p>
      </div>
    </Link>
  );
}
