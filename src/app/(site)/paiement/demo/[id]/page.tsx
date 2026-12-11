import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { demoMode } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/safe-next";
import { formatPrice } from "@/lib/format";
import { DemoCheckout } from "./DemoCheckout";

export const metadata: Metadata = { title: "Paiement simulé", robots: { index: false } };

/** Page de paiement simulée : uniquement en mode démo, sans clés Stripe. */
export default async function DemoPaymentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  if (!demoMode) notFound();
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(["parent"], `/paiement/demo/${id}`);
  const { data: p } = await createAdminClient().from("payments").select("id, guardian_id, credits, amount_cents, status, provider, kind, payment_items(price_cents, products(title, kind))").eq("id", id).maybeSingle();
  if (!p || p.guardian_id !== user.id || p.provider !== "demo") notFound();
  return (
    <div className="container-page max-w-lg pt-10 pb-20">
      <p className="inline-flex rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">Paiement simulé · mode démo · aucun débit</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink">{formatPrice(p.amount_cents)}</h1>
      <p className="mt-1 text-ink-2">
        {p.kind === "product"
          ? `Boutique · ${p.payment_items.length} produit${p.payment_items.length > 1 ? "s" : ""}`
          : p.kind === "gift_card"
            ? `Carte cadeau · ${p.credits} crédits (${p.credits} h de cours)`
            : `${p.credits} crédit${p.credits > 1 ? "s" : ""} de cours`}{" "}
        · Elevea
      </p>
      {p.kind === "product" ? (
        <ul className="mt-5 divide-y divide-black/[0.06] border-y border-black/[0.06]">
          {p.payment_items.map((i, n) => (
            <li key={n} className="flex justify-between gap-4 py-2.5 text-sm">
              <span className="text-ink">
                <span className="text-muted">{i.products?.kind === "video" ? "Vidéo" : "Guide PDF"} · </span>
                {i.products?.title}
              </span>
              <span className="text-ink-2 tnum">{formatPrice(i.price_cents, { forceDecimals: true })}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-8">
        {p.status === "created" || p.status === "pending" ? (
          <DemoCheckout paymentId={p.id} amountLabel={formatPrice(p.amount_cents)} next={safeNext(sp.next, "")} />
        ) : (
          <p className="text-ink-2">Ce paiement est déjà traité.</p>
        )}
      </div>
    </div>
  );
}
