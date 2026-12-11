"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { demoMode } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { safeNext } from "@/lib/safe-next";
import { abandonCartPayment } from "@/lib/payments";
import { readCart, writeCart } from "@/lib/cart";

/** Panier non payé : ses produits reviennent dans le panier, qu'on affiche. */
async function backToCart(paymentId: string, guardianId: string, reason: "annule" | "refuse"): Promise<never> {
  const restored = await abandonCartPayment(paymentId, guardianId);
  if (restored.length) await writeCart([...(await readCart()), ...restored]);
  redirect(`/panier?${reason}=1`);
}

export type DemoState = { error?: string } | undefined;

export async function completeDemoPayment(_: DemoState, form: FormData): Promise<DemoState> {
  if (!demoMode) return { error: "Indisponible." };
  const user = await getCurrentUser();
  if (!user || user.role !== "parent") return { error: "Session expirée." };
  const id = String(form.get("payment") ?? "");
  const outcome = String(form.get("outcome") ?? "");
  const method = String(form.get("method") ?? "");
  const next = safeNext(form.get("next"), "");
  const db = createAdminClient();
  const { data: p } = await db.from("payments").select("id, guardian_id, amount_cents, currency, provider, kind").eq("id", id).maybeSingle();
  if (!p || p.guardian_id !== user.id || p.provider !== "demo") return { error: "Paiement introuvable." };
  const back = next ? `&next=${encodeURIComponent(next)}` : "";
  const gift = p.kind === "gift_card";
  const product = p.kind === "product";
  if (outcome === "cancel") {
    await db.rpc("mark_payment_unsuccessful", { p_payment: p.id, p_status: "expired", p_reason: "Annulé (démo)" });
    if (product) await backToCart(p.id, user.id, "annule");
    redirect(gift ? `/parent/cadeaux?annule=${p.id}` : `/parent/credits?annule=${p.id}${back}`);
  }
  if (outcome === "fail") {
    await db.rpc("mark_payment_unsuccessful", { p_payment: p.id, p_status: "failed", p_reason: "Refus simulé (démo)" });
    if (product) await backToCart(p.id, user.id, "refuse");
    redirect(gift ? `/parent/cadeaux?paiement=${p.id}` : `/parent/credits/retour?paiement=${p.id}${back}`);
  }
  if (!["demo_visa", "demo_bancontact", "demo_paypal"].includes(method)) return { error: "Choisissez un moyen de paiement." };
  // Même chemin que le webhook Stripe : montant contrôlé côté base, idempotent.
  await db.rpc("confirm_credit_purchase", {
    p_payment: p.id,
    p_amount: p.amount_cents,
    p_currency: p.currency,
    p_provider_payment_id: `demo_${p.id}`,
    p_method: method,
  });
  after(() => flushOutbox());
  redirect(product ? `/parent/guides?paiement=${p.id}` : gift ? `/parent/cadeaux?paiement=${p.id}` : `/parent/credits/retour?paiement=${p.id}${back}`);
}
