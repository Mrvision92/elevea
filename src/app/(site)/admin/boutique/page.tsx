import Link from "next/link";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import { mapProduct, productFormat } from "@/lib/shop";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Flash } from "@/components/admin/Flash";
import { ProductCover } from "@/components/shop/ProductCover";
import { ProductForm } from "./ProductForm";
import { toggleProduct } from "./actions";

export const metadata: Metadata = { title: "Boutique · Administration", robots: { index: false } };

export default async function AdminShop({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const db = createAdminClient();
  const [{ data: rows }, { data: sales }] = await Promise.all([
    db.from("products").select("id, slug, kind, title, summary, description, contents, audience, price_cents, pages, duration_seconds, tone, cover_path, published, file_path, created_at").order("created_at", { ascending: false }),
    // Un paiement de la boutique peut contenir plusieurs produits : les ventes se comptent par article.
    db.from("payment_items").select("product_id, price_cents, payments!inner(status)").in("payments.status", ["paid", "refunded", "partially_refunded"]),
  ]);
  const stats = new Map<string, { sold: number; revenue: number; refunded: number }>();
  for (const s of sales ?? []) {
    const st = stats.get(s.product_id) ?? { sold: 0, revenue: 0, refunded: 0 };
    if (s.payments.status === "paid") {
      st.sold += 1;
      st.revenue += s.price_cents;
    } else st.refunded += 1;
    stats.set(s.product_id, st);
  }
  const total = [...stats.values()].reduce((a, s) => ({ sold: a.sold + s.sold, revenue: a.revenue + s.revenue }), { sold: 0, revenue: 0 });

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Boutique"
        lead={`Guides PDF et vidéos. ${total.sold} vente${total.sold > 1 ? "s" : ""} · ${formatPrice(total.revenue, { forceDecimals: true })} encaissés (hors remboursements).`}
        actions={<Link href="/boutique" className="text-sm font-semibold text-brand hover:underline">Voir la boutique →</Link>}
      />
      <Flash sp={sp} />

      <Panel title="Produits" id="produits">
        {rows?.length ? (
          <ul className="grid gap-3">
            {rows.map((r) => {
              const p = mapProduct(r);
              const st = stats.get(r.id) ?? { sold: 0, revenue: 0, refunded: 0 };
              return (
                <li key={r.id} className="rounded-[22px] bg-canvas p-4 md:p-5">
                  <div className="grid gap-4 sm:grid-cols-[8rem_1fr_auto] sm:items-center">
                    <ProductCover kind={p.kind} title={p.title} tone={p.tone} coverUrl={p.coverUrl} sizes="128px" className="w-32 rounded-2xl" />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{p.title}</span>
                        <Badge tone={r.published ? "success" : "neutral"}>{r.published ? "Publié" : "Brouillon"}</Badge>
                        {!r.file_path ? <Badge tone="warning">Sans fichier</Badge> : null}
                      </p>
                      <p className="mt-1 text-sm text-ink-2 tnum">
                        {productFormat(p)} · {formatPrice(p.priceCents, { forceDecimals: true })}
                        {p.audience ? ` · ${p.audience}` : ""}
                      </p>
                      <p className="mt-1 text-sm text-muted tnum">
                        {st.sold} vente{st.sold > 1 ? "s" : ""} · {formatPrice(st.revenue, { forceDecimals: true })}
                        {st.refunded ? ` · ${st.refunded} remboursée${st.refunded > 1 ? "s" : ""}` : ""}
                      </p>
                    </div>
                    <form action={toggleProduct} className="sm:justify-self-end">
                      <input type="hidden" name="product" value={r.id} />
                      <input type="hidden" name="publish" value={r.published ? "0" : "1"} />
                      <Button type="submit" size="sm" variant="secondary">{r.published ? "Retirer" : "Publier"}</Button>
                    </form>
                  </div>
                  <details className="mt-3">
                    <summary className="hit inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand">Modifier</summary>
                    <div className="mt-3 rounded-[18px] bg-white p-4 md:p-5">
                      <ProductForm
                        product={{
                          id: p.id,
                          kind: p.kind,
                          title: p.title,
                          summary: p.summary,
                          description: p.description,
                          contents: p.contents,
                          audience: p.audience,
                          priceCents: p.priceCents,
                          pages: p.pages,
                          durationSeconds: p.durationSeconds,
                          tone: p.tone,
                          published: r.published,
                          hasFile: Boolean(r.file_path),
                          coverUrl: p.coverUrl,
                        }}
                      />
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Aucun produit">Ajoutez un premier guide ou une vidéo ci-dessous.</EmptyState>
        )}
      </Panel>

      <Panel title="Ajouter un produit" id="ajouter">
        <p className="mb-5 max-w-2xl text-sm text-ink-2">
          Le fichier est envoyé directement dans le stockage privé ; seules les familles qui l&apos;ont acheté reçoivent un lien temporaire pour le lire.
          Prix habituels : 4,99 € pour un PDF, 7,99 € pour une vidéo.
        </p>
        <ProductForm />
      </Panel>
    </div>
  );
}
