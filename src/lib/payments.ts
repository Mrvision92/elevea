import "server-only";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { demoMode, env, siteUrl, stripeConfigured } from "@/lib/env";
import { creditsPerCourse, parseCreditPacks } from "@/lib/pricing";

let stripeClient: Stripe | null = null;
export function getStripe(): Stripe {
  if (!env.stripeSecretKey) throw new Error("STRIPE_SECRET_KEY manquante");
  if (!stripeClient) stripeClient = new Stripe(env.stripeSecretKey, { appInfo: { name: "elevea" } });
  return stripeClient;
}

export const MAX_CREDITS_PER_PURCHASE = 40;

export type CheckoutResult = { ok: true; url: string } | { ok: false; error: string };

/**
 * Crée l'achat (statut « created ») puis la session de paiement.
 * Le montant vient toujours de la base (prix du crédit × quantité), jamais du navigateur.
 */
export async function startCreditCheckout(opts: {
  guardianId: string;
  email: string | null;
  credits: number;
  returnTo?: string;
}): Promise<CheckoutResult> {
  const credits = Math.trunc(opts.credits);
  if (!Number.isFinite(credits) || credits < 1 || credits > MAX_CREDITS_PER_PURCHASE) {
    return { ok: false, error: "Choisissez l'un des packs proposés." };
  }
  const provider = stripeConfigured ? "stripe" : demoMode ? "demo" : null;
  if (!provider) return { ok: false, error: "Le paiement n'est pas encore configuré sur ce site." };

  const db = createAdminClient();
  const { data: settings } = await db.from("app_settings").select("credit_packs, course_minutes").single();
  // Le prix vient toujours de la base : seules les quantités des packs sont acceptées.
  const pack = parseCreditPacks(settings?.credit_packs).find((p) => p.credits === credits);
  if (!pack) return { ok: false, error: "Choisissez l'un des packs proposés." };
  const unit = pack.unitPriceCents;
  const { data: payment, error } = await db
    .from("payments")
    .insert({ guardian_id: opts.guardianId, credits, unit_price_cents: unit, amount_cents: unit * credits, provider })
    .select("id")
    .single();
  if (error || !payment) return { ok: false, error: "Impossible de préparer le paiement. Réessayez." };

  const back = opts.returnTo ? `&next=${encodeURIComponent(opts.returnTo)}` : "";
  if (provider === "demo") {
    return { ok: true, url: `/paiement/demo/${payment.id}?${back.slice(1)}` };
  }

  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        locale: "fr",
        currency: "eur",
        client_reference_id: payment.id,
        customer_email: opts.email ?? undefined,
        // Filtre sur les moyens activés dans le Dashboard : Visa/Mastercard, Bancontact, PayPal.
        allowed_payment_method_types: (env.stripePaymentMethodTypes?.length
          ? env.stripePaymentMethodTypes
          : ["card", "bancontact", "paypal"]) as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[],
        line_items: [
          {
            quantity: credits,
            price_data: {
              currency: "eur",
              unit_amount: unit,
              product_data: {
                name: credits > 1 ? `Pack de ${credits} crédits de cours (${credits} h)` : "Crédit de cours (1 h)",
                description: `1 crédit = 1 heure de cours en ligne en groupe de 4. Un cours de ${(settings?.course_minutes ?? 120) / 60} h utilise ${creditsPerCourse(settings?.course_minutes ?? 120)} crédits.`,
              },
            },
          },
        ],
        metadata: { payment_id: payment.id },
        payment_intent_data: { metadata: { payment_id: payment.id }, description: `${credits} crédit(s) de cours` },
        success_url: `${siteUrl}/parent/credits/retour?paiement=${payment.id}&session_id={CHECKOUT_SESSION_ID}${back}`,
        cancel_url: `${siteUrl}/parent/credits?annule=${payment.id}${back}`,
      },
      { idempotencyKey: `checkout:${payment.id}` },
    );
    await db.from("payments").update({ provider_session_id: session.id, status: "pending" }).eq("id", payment.id);
    if (!session.url) return { ok: false, error: "Stripe n'a pas renvoyé de page de paiement." };
    return { ok: true, url: session.url };
  } catch (e) {
    await db.rpc("mark_payment_unsuccessful", { p_payment: payment.id, p_status: "failed", p_reason: String((e as Error).message).slice(0, 280) });
    return { ok: false, error: "Le service de paiement ne répond pas. Réessayez dans un instant." };
  }
}

/**
 * Carte cadeau : paiement « gift_card » + carte en attente, créés ensemble par la base.
 * Le prix vient de app_settings.gift_card_packs ; le code n'est montré qu'une fois la carte payée.
 */
export async function startGiftCardCheckout(opts: {
  guardianId: string;
  email: string | null;
  credits: number;
  recipient: string;
  message: string;
}): Promise<CheckoutResult> {
  const credits = Math.trunc(opts.credits);
  const provider = stripeConfigured ? "stripe" : demoMode ? "demo" : null;
  if (!provider) return { ok: false, error: "Le paiement n'est pas encore configuré sur ce site." };
  const db = createAdminClient();
  const { data, error } = await db.rpc("create_gift_card_purchase", {
    p_actor: opts.guardianId,
    p_credits: credits,
    p_provider: provider,
    p_recipient: opts.recipient,
    p_message: opts.message,
  });
  const res = data as { ok: boolean; error?: string; payment_id?: string; unit_price_cents?: number } | null;
  if (error || !res?.ok || !res.payment_id) {
    return { ok: false, error: res?.error === "pack" ? "Choisissez l'une des cartes proposées." : "Impossible de préparer le paiement. Réessayez." };
  }
  const paymentId = res.payment_id;
  if (provider === "demo") return { ok: true, url: `/paiement/demo/${paymentId}` };

  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        locale: "fr",
        currency: "eur",
        client_reference_id: paymentId,
        customer_email: opts.email ?? undefined,
        allowed_payment_method_types: (env.stripePaymentMethodTypes?.length
          ? env.stripePaymentMethodTypes
          : ["card", "bancontact", "paypal"]) as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[],
        line_items: [
          {
            quantity: credits,
            price_data: {
              currency: "eur",
              unit_amount: res.unit_price_cents!,
              product_data: {
                name: `Carte cadeau Elevea · ${credits} crédits (${credits} h de cours)`,
                description: "À offrir : la famille ajoute la carte à son compte avec le code reçu. Valable 2 ans.",
              },
            },
          },
        ],
        metadata: { payment_id: paymentId, kind: "gift_card" },
        payment_intent_data: { metadata: { payment_id: paymentId, kind: "gift_card" }, description: `Carte cadeau ${credits} crédits` },
        success_url: `${siteUrl}/parent/cadeaux?paiement=${paymentId}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${siteUrl}/parent/cadeaux?annule=${paymentId}`,
      },
      { idempotencyKey: `checkout:${paymentId}` },
    );
    await db.from("payments").update({ provider_session_id: session.id, status: "pending" }).eq("id", paymentId);
    if (!session.url) return { ok: false, error: "Stripe n'a pas renvoyé de page de paiement." };
    return { ok: true, url: session.url };
  } catch (e) {
    await db.rpc("mark_payment_unsuccessful", { p_payment: paymentId, p_status: "failed", p_reason: String((e as Error).message).slice(0, 280) });
    return { ok: false, error: "Le service de paiement ne répond pas. Réessayez dans un instant." };
  }
}

export type CartCheckoutResult = CheckoutResult | { ok: false; error: string; remove: string[] };

/**
 * Panier de la boutique : un paiement « product » pour plusieurs guides et vidéos.
 * Les prix viennent de la base (prix du catalogue), jamais du navigateur.
 * Si un produit n'est plus en vente ou que la famille l'a déjà, rien n'est créé :
 * `remove` liste les produits à retirer du panier.
 */
export async function startCartCheckout(opts: { guardianId: string; email: string | null; productIds: string[] }): Promise<CartCheckoutResult> {
  const provider = stripeConfigured ? "stripe" : demoMode ? "demo" : null;
  if (!provider) return { ok: false, error: "Le paiement n'est pas encore configuré sur ce site." };
  const db = createAdminClient();
  const { data, error } = await db.rpc("create_cart_purchase", { p_actor: opts.guardianId, p_products: opts.productIds, p_provider: provider });
  type Item = { id: string; title: string; kind: string; slug: string; price_cents: number };
  const res = data as { ok: boolean; error?: string; products?: string[]; payment_id?: string; amount_cents?: number; items?: Item[] } | null;
  if (error || !res?.ok || !res.payment_id || !res.items?.length) {
    const n = res?.products?.length ?? 0;
    if (res?.error === "owned") {
      return { ok: false, remove: res.products ?? [], error: n > 1 ? `Votre famille a déjà ${n} de ces produits : retirés du panier. Vérifiez le total, puis payez.` : "Votre famille a déjà l'un de ces produits : retiré du panier. Vérifiez le total, puis payez." };
    }
    if (res?.error === "unavailable") {
      return { ok: false, remove: res.products ?? [], error: "Un produit n'est plus en vente : retiré du panier. Vérifiez le total, puis payez." };
    }
    const reasons: Record<string, string> = {
      empty: "Votre panier est vide.",
      too_many: "Vingt produits au plus par paiement.",
      forbidden: "Seul un compte parent peut acheter.",
    };
    return { ok: false, error: reasons[res?.error ?? ""] ?? "Impossible de préparer le paiement. Réessayez." };
  }
  const paymentId = res.payment_id;
  if (provider === "demo") return { ok: true, url: `/paiement/demo/${paymentId}` };

  const label = res.items.length === 1 ? res.items[0].title : `Boutique Elevea · ${res.items.length} produits`;
  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        locale: "fr",
        currency: "eur",
        client_reference_id: paymentId,
        customer_email: opts.email ?? undefined,
        allowed_payment_method_types: (env.stripePaymentMethodTypes?.length
          ? env.stripePaymentMethodTypes
          : ["card", "bancontact", "paypal"]) as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[],
        line_items: res.items.map((it) => ({
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: it.price_cents,
            product_data: {
              name: it.title,
              description: it.kind === "video" ? "Vidéo Elevea, accessible depuis votre espace." : "Guide PDF Elevea, accessible depuis votre espace.",
            },
          },
        })),
        metadata: { payment_id: paymentId, kind: "product" },
        payment_intent_data: { metadata: { payment_id: paymentId, kind: "product" }, description: label.slice(0, 200) },
        success_url: `${siteUrl}/parent/guides?paiement=${paymentId}&session_id={CHECKOUT_SESSION_ID}`,
        // Retour sans payer : le panier est restauré tel quel.
        cancel_url: `${siteUrl}/panier/reprendre?paiement=${paymentId}`,
      },
      { idempotencyKey: `checkout:${paymentId}` },
    );
    await db.from("payments").update({ provider_session_id: session.id, status: "pending" }).eq("id", paymentId);
    if (!session.url) return { ok: false, error: "Stripe n'a pas renvoyé de page de paiement." };
    return { ok: true, url: session.url };
  } catch (e) {
    await db.rpc("mark_payment_unsuccessful", { p_payment: paymentId, p_status: "failed", p_reason: String((e as Error).message).slice(0, 280) });
    return { ok: false, error: "Le service de paiement ne répond pas. Réessayez dans un instant." };
  }
}

/**
 * Paiement de panier abandonné (bouton « annuler », refus, retour arrière) : le
 * paiement est clos (session Stripe expirée) et ses produits reviennent au panier.
 * Rien n'est rendu si le paiement a abouti, ou est en cours d'aboutir, entre-temps.
 */
export async function abandonCartPayment(paymentId: string, guardianId: string): Promise<string[]> {
  const db = createAdminClient();
  const { data: p } = await db
    .from("payments")
    .select("id, guardian_id, kind, status, provider, provider_session_id, payment_items(product_id)")
    .eq("id", paymentId)
    .maybeSingle();
  if (!p || p.guardian_id !== guardianId || p.kind !== "product") return [];
  if (p.status === "pending" && p.provider === "stripe" && p.provider_session_id) {
    try {
      await getStripe().checkout.sessions.expire(p.provider_session_id);
    } catch {
      // Session déjà payée ou close : son état réel décide.
      const outcome = await reconcileCheckout(p.id, p.provider_session_id).catch(() => null);
      if (outcome === "confirmed" || outcome === "already_confirmed" || outcome === "pending") return [];
    }
  }
  if (p.status === "created" || p.status === "pending") {
    await db.rpc("mark_payment_unsuccessful", { p_payment: p.id, p_status: "expired", p_reason: "Panier repris" });
  }
  const { data: now } = await db.from("payments").select("status").eq("id", p.id).single();
  if (!now || (now.status !== "expired" && now.status !== "failed")) return [];
  return (p.payment_items ?? []).map((i) => i.product_id);
}

type Outcome = "confirmed" | "already_confirmed" | "amount_mismatch" | "not_found" | "pending" | "failed" | "expired" | "ignored";

async function methodOf(paymentIntent: string | Stripe.PaymentIntent | null): Promise<{ id: string | null; method: string | null }> {
  if (!paymentIntent) return { id: null, method: null };
  try {
    const pi =
      typeof paymentIntent === "string"
        ? await getStripe().paymentIntents.retrieve(paymentIntent, { expand: ["payment_method"] })
        : paymentIntent;
    const pm = pi.payment_method;
    const type = pm && typeof pm !== "string" ? pm.type : (pi.payment_method_types?.[0] ?? null);
    const brand = pm && typeof pm !== "string" && pm.type === "card" ? pm.card?.brand : null;
    return { id: pi.id, method: brand ? `card:${brand}` : type };
  } catch {
    return { id: typeof paymentIntent === "string" ? paymentIntent : paymentIntent.id, method: null };
  }
}

/** Applique l'état d'une session Checkout. Idempotent : peut être rejoué sans double crédit. */
export async function applyCheckoutSession(session: Stripe.Checkout.Session): Promise<Outcome> {
  const paymentId = session.metadata?.payment_id ?? session.client_reference_id;
  if (!paymentId) return "ignored";
  const db = createAdminClient();
  if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
    const { id, method } = await methodOf(session.payment_intent);
    const { data } = await db.rpc("confirm_credit_purchase", {
      p_payment: paymentId,
      p_amount: session.amount_total ?? -1,
      p_currency: session.currency ?? "",
      p_provider_payment_id: id ?? "",
      p_method: method ?? "",
    });
    return ((data as { outcome?: Outcome } | null)?.outcome ?? "not_found") as Outcome;
  }
  if (session.status === "expired") {
    await db.rpc("mark_payment_unsuccessful", { p_payment: paymentId, p_status: "expired", p_reason: "Session expirée" });
    return "expired";
  }
  await db.from("payments").update({ status: "pending" }).eq("id", paymentId).eq("status", "created");
  return "pending";
}

/**
 * Traite un événement Stripe déjà vérifié (signature contrôlée par l'appelant).
 * Chaque événement n'est traité qu'une fois (table payment_events).
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<string> {
  const db = createAdminClient();
  const { data: inserted } = await db
    .from("payment_events")
    .upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true })
    .select("id");
  if (!inserted?.length) {
    const { data: prev } = await db.from("payment_events").select("processed_at, outcome").eq("id", event.id).maybeSingle();
    if (prev?.processed_at) return `duplicate:${prev.outcome ?? ""}`;
  }

  let outcome = "ignored";
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.expired":
      outcome = await applyCheckoutSession(event.data.object);
      break;
    case "checkout.session.async_payment_failed": {
      const s = event.data.object;
      const paymentId = s.metadata?.payment_id ?? s.client_reference_id;
      if (paymentId) await db.rpc("mark_payment_unsuccessful", { p_payment: paymentId, p_status: "failed", p_reason: "Paiement refusé" });
      outcome = "failed";
      break;
    }
    case "refund.created":
    case "refund.updated":
    case "refund.failed": {
      const r = event.data.object;
      const refundId = r.metadata?.refund_id;
      const status = r.status === "succeeded" ? "succeeded" : r.status === "failed" || r.status === "canceled" ? "failed" : null;
      if (refundId && status) {
        await db.rpc("settle_refund", { p_refund: refundId, p_status: status, p_provider_refund_id: r.id, p_failure: r.failure_reason ?? "" });
        outcome = `refund_${status}`;
      }
      break;
    }
  }
  await db.from("payment_events").update({ processed_at: new Date().toISOString(), outcome }).eq("id", event.id);
  return outcome;
}

/** Au retour de Stripe : relit la session pour ne pas dépendre uniquement du webhook. */
export async function reconcileCheckout(paymentId: string, sessionId: string): Promise<Outcome> {
  if (!stripeConfigured) return "ignored";
  const db = createAdminClient();
  const { data: p } = await db.from("payments").select("provider_session_id").eq("id", paymentId).maybeSingle();
  if (!p || p.provider_session_id !== sessionId) return "not_found";
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  return applyCheckoutSession(session);
}

/** Remboursement en argent de crédits non utilisés (équipe). */
export async function refundPayment(opts: {
  paymentId: string;
  credits: number;
  reason: "requested_by_customer" | "duplicate" | "service_issue" | "other";
  actorId: string;
  idempotencyKey: string;
}): Promise<{ ok: boolean; error?: string; status?: string }> {
  const db = createAdminClient();
  const { data } = await db.rpc("request_credit_refund", {
    p_payment: opts.paymentId,
    p_credits: opts.credits,
    p_reason: opts.reason,
    p_idempotency_key: opts.idempotencyKey,
    p_actor: opts.actorId,
  });
  const res = data as { ok: boolean; error?: string; refund_id?: string; amount_cents?: number; provider?: string; provider_payment_id?: string; duplicate?: boolean; status?: string };
  if (!res?.ok || !res.refund_id) return { ok: false, error: res?.error ?? "error" };
  if (res.duplicate) return { ok: true, status: res.status };

  if (res.provider !== "stripe") {
    await db.rpc("settle_refund", { p_refund: res.refund_id, p_status: "succeeded", p_provider_refund_id: `demo_${res.refund_id}`, p_failure: "" });
    return { ok: true, status: "succeeded" };
  }
  try {
    const refund = await getStripe().refunds.create(
      {
        payment_intent: res.provider_payment_id!,
        amount: res.amount_cents,
        reason: opts.reason === "duplicate" ? "duplicate" : "requested_by_customer",
        metadata: { refund_id: res.refund_id, payment_id: opts.paymentId },
      },
      { idempotencyKey: `refund:${res.refund_id}` },
    );
    const status = refund.status === "succeeded" ? "succeeded" : refund.status === "failed" || refund.status === "canceled" ? "failed" : null;
    if (status) {
      await db.rpc("settle_refund", { p_refund: res.refund_id, p_status: status, p_provider_refund_id: refund.id, p_failure: refund.failure_reason ?? "" });
    } else {
      await db.from("refunds").update({ provider_refund_id: refund.id }).eq("id", res.refund_id);
    }
    return { ok: true, status: status ?? "pending" };
  } catch (e) {
    await db.rpc("settle_refund", { p_refund: res.refund_id, p_status: "failed", p_provider_refund_id: "", p_failure: String((e as Error).message).slice(0, 280) });
    return { ok: false, error: "stripe_error" };
  }
}

export const methodLabel = (m: string | null | undefined) => {
  if (!m) return "—";
  if (m.startsWith("card:")) return `Carte ${m.slice(5).replace(/^\w/, (c) => c.toUpperCase())}`;
  return { card: "Carte", bancontact: "Bancontact", paypal: "PayPal", demo_visa: "Visa (simulé)", demo_bancontact: "Bancontact (simulé)", demo_paypal: "PayPal (simulé)" }[m] ?? m;
};
