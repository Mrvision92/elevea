import type Stripe from "stripe";
import { NextResponse, type NextRequest } from "next/server";
import { after } from "next/server";
import { env } from "@/lib/env";
import { getStripe, handleStripeEvent } from "@/lib/payments";
import { flushOutbox } from "@/lib/email";

/** Webhook Stripe : signature vérifiée sur le corps brut, traitement idempotent. */
export async function POST(request: NextRequest) {
  if (!env.stripeSecretKey || !env.stripeWebhookSecret) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, env.stripeWebhookSecret);
  } catch {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }
  try {
    const outcome = await handleStripeEvent(event);
    after(() => flushOutbox());
    return NextResponse.json({ received: true, outcome });
  } catch {
    // 500 : Stripe renverra l'événement plus tard.
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
