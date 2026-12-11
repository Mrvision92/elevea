import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripeConfigured } from "@/lib/env";
import { reconcileCheckout } from "@/lib/payments";
import { getLibrary, getProducts } from "@/lib/shop";
import { PageHeader } from "@/components/space/PageHeader";
import { AutoRefresh } from "@/components/space/AutoRefresh";
import { Notice } from "@/components/ui/Notice";
import { Library } from "@/components/shop/Library";
import { frList } from "@/lib/format";

export const metadata: Metadata = { title: "Guides et vidéos" };

export default async function ParentGuidesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["parent"], "/parent/guides");
  const paymentId = /^[0-9a-f-]{36}$/.test(sp.paiement ?? "") ? sp.paiement! : null;
  // Retour de Stripe : relecture de la session sans attendre le webhook (idempotent).
  if (paymentId && sp.session_id && stripeConfigured) {
    try {
      await reconcileCheckout(paymentId, sp.session_id);
    } catch {
      /* le webhook prendra le relais */
    }
  }
  const pay = paymentId
    ? (await createAdminClient().from("payments").select("id, guardian_id, status, kind, products(title)").eq("id", paymentId).maybeSingle()).data
    : null;
  const mine = pay && pay.guardian_id === user.id && pay.kind === "product" ? pay : null;
  const [items, catalog] = await Promise.all([getLibrary(user), getProducts()]);
  const owned = new Set(items.map((p) => p.id));

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Guides et vidéos"
        lead="Tout ce que vous achetez dans la boutique est ici, et aussi dans l'espace de vos enfants qui ont un accès élève."
      />
      {mine ? (
        mine.status === "paid" ? (
          <Notice tone="success" role="status" title="Merci, c'est prêt">
            {mine.products.length > 1
              ? `${frList(mine.products.map((p) => `« ${p.title} »`))} sont disponibles ci-dessous.`
              : `« ${mine.products[0]?.title ?? "Votre achat"} » est disponible ci-dessous.`}
          </Notice>
        ) : mine.status === "failed" || mine.status === "expired" ? (
          <Notice tone="warning" title="Paiement non abouti">Rien n&apos;a été débité. Vous pouvez réessayer depuis le panier.</Notice>
        ) : (
          <Notice tone="info" title="Paiement en cours de confirmation">
            <span className="flex flex-col gap-2">
              Certains moyens de paiement prennent quelques instants. Vos achats apparaissent dès la confirmation.
              <AutoRefresh seconds={4} label="Vérification automatique toutes les 4 secondes" />
            </span>
          </Notice>
        )
      ) : null}
      <Library items={items} others={catalog.filter((p) => !owned.has(p.id))} base="/parent/guides" />
    </div>
  );
}
