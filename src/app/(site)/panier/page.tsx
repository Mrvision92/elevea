import Link from "next/link";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { canShop, getCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { productFormat } from "@/lib/shop";
import { createAdminClient } from "@/lib/supabase/admin";
import { nowMs } from "@/lib/clock";
import { ProductCover } from "@/components/shop/ProductCover";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { removeFromCart } from "./actions";
import { CheckoutButton } from "./CheckoutButton";

export const metadata: Metadata = { title: "Panier", robots: { index: false } };

export default async function CartPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const cart = await getCart(user);
  const n = cart.payable.length;

  // Panier vide alors qu'un paiement a été ouvert puis laissé (retour arrière) : on propose de le reprendre.
  const pending =
    user?.role === "parent" && !cart.items.length
      ? (
          await createAdminClient()
            .from("payments")
            .select("id, amount_cents")
            .eq("guardian_id", user.id)
            .eq("kind", "product")
            .in("status", ["created", "pending"])
            .gte("created_at", new Date(nowMs() - 2 * 3_600_000).toISOString())
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        ).data
      : null;

  return (
    <div className="container-page pt-10 pb-12 md:pt-16">
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/boutique" className="hover:text-ink">Guides et vidéos</Link>
      </nav>
      <h1 className="mt-3 text-[2.25rem] leading-[1.05] font-bold tracking-[-0.035em] text-ink md:text-[3rem]">Panier</h1>

      <div className="mt-6 grid max-w-2xl gap-3">
        {sp.annule ? <Notice tone="info" role="status">Paiement annulé : rien n&apos;a été débité. Votre panier est intact.</Notice> : null}
        {sp.refuse ? <Notice tone="warning" role="status">Paiement refusé : rien n&apos;a été débité. Votre panier est intact, vous pouvez réessayer.</Notice> : null}
      </div>

      {!canShop(user) ? (
        <p className="mt-8 max-w-xl text-lg text-ink-2">
          {user?.role === "student"
            ? "C'est ton parent qui achète les guides et les vidéos, depuis son espace. Ils apparaissent ensuite aussi dans le tien."
            : "Les achats se font depuis un compte parent."}
        </p>
      ) : !cart.items.length ? (
        <div className="mt-8 grid max-w-xl gap-5">
          <p className="text-lg text-ink-2">Votre panier est vide. Ajoutez des guides ou des vidéos depuis la boutique.</p>
          {pending ? (
            <Notice tone="info" title="Un paiement n'a pas été terminé">
              <span className="flex flex-col items-start gap-2">
                Panier de {formatPrice(pending.amount_cents)} ouvert il y a peu, sans paiement.
                {/* Lien simple (pas de préchargement) : la reprise clôt l'ancien paiement. */}
                <a href={`/panier/reprendre?paiement=${pending.id}`} className="font-semibold text-brand hover:underline">Reprendre ce panier</a>
              </span>
            </Notice>
          ) : null}
          <Link href="/boutique" className={buttonClass("primary", "lg", "self-start")}>Voir les guides et vidéos</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-12">
          <ul className="grid content-start gap-3 lg:col-span-7" aria-label="Produits du panier">
            {cart.items.map((p) => {
              const owned = cart.owned.has(p.id);
              return (
                <li key={p.id} className="flex gap-4 rounded-[var(--radius-card)] bg-white p-3 ring-1 ring-line sm:gap-5 sm:p-4">
                  <Link href={`/boutique/${p.slug}`} className="w-28 shrink-0 sm:w-36" tabIndex={-1} aria-hidden>
                    <ProductCover kind={p.kind} title={p.title} tone={p.tone} coverUrl={p.coverUrl} sizes="144px" className="rounded-[14px]" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-xs font-semibold text-brand sm:text-sm">{productFormat(p)}</p>
                    <Link href={`/boutique/${p.slug}`} className="mt-0.5 line-clamp-2 font-semibold leading-snug text-pretty text-ink hover:underline">
                      {p.title}
                    </Link>
                    <div className="mt-auto flex items-end justify-between gap-3 pt-2">
                      <form action={removeFromCart}>
                        <input type="hidden" name="product" value={p.id} />
                        <button type="submit" className="hit -ml-1 rounded-full px-1 text-sm font-medium text-muted hover:text-danger" aria-label={`Retirer « ${p.title} » du panier`}>
                          Retirer
                        </button>
                      </form>
                      {owned ? (
                        <span className="text-right text-sm font-semibold text-success">Déjà dans vos guides</span>
                      ) : (
                        <span className="font-semibold text-ink tnum">{formatPrice(p.priceCents, { forceDecimals: true })}</span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside aria-labelledby="recap" className="lg:col-span-5">
            <div className="grid gap-5 rounded-[var(--radius-card)] bg-canvas p-5 md:p-7 lg:sticky lg:top-24">
              <h2 id="recap" className="sr-only">Récapitulatif</h2>
              <dl className="grid gap-2 text-ink-2">
                <div className="flex justify-between gap-4">
                  <dt>{n} produit{n > 1 ? "s" : ""}</dt>
                  <dd className="tnum">{formatPrice(cart.totalCents, { forceDecimals: true })}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-black/[0.08] pt-3">
                  <dt className="font-semibold text-ink">Total TVAC</dt>
                  <dd className="font-display text-[2rem] leading-none font-bold tracking-[-0.03em] text-ink tnum">{formatPrice(cart.totalCents, { forceDecimals: true })}</dd>
                </div>
              </dl>
              {n === 0 ? (
                <p className="text-ink-2">Votre famille a déjà tous ces produits : retirez-les du panier.</p>
              ) : user ? (
                <CheckoutButton label={`Payer ${formatPrice(cart.totalCents, { forceDecimals: true })}`} />
              ) : (
                <div className="grid gap-2">
                  <Link href={`/connexion?next=${encodeURIComponent("/panier")}`} className={buttonClass("primary", "lg")}>Se connecter pour payer</Link>
                  <Link href={`/inscription?next=${encodeURIComponent("/panier")}`} className={buttonClass("secondary", "lg")}>Créer un compte parent</Link>
                </div>
              )}
              <p className="text-sm leading-relaxed text-muted">
                Un seul paiement par Visa, Bancontact ou PayPal. Accès immédiat dans votre espace et dans celui de chaque enfant qui a un accès élève.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
