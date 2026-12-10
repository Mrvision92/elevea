import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { reconcileCheckout } from "@/lib/payments";
import { safeNext } from "@/lib/safe-next";
import { formatPrice } from "@/lib/format";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { AutoRefresh } from "@/components/space/AutoRefresh";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

export default async function PaymentReturn({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["parent"], "/parent/credits");
  const id = /^[0-9a-f-]{36}$/.test(sp.paiement ?? "") ? sp.paiement! : null;
  const next = safeNext(sp.next, "");
  const db = createAdminClient();
  let payment = id
    ? (await db.from("payments").select("id, guardian_id, credits, amount_cents, status, provider, kind").eq("id", id).maybeSingle()).data
    : null;
  if (payment?.kind === "product") redirect(`/parent/guides?paiement=${payment.id}${sp.session_id ? `&session_id=${encodeURIComponent(sp.session_id)}` : ""}`);
  if (payment?.kind === "gift_card") redirect(`/parent/cadeaux?paiement=${payment.id}${sp.session_id ? `&session_id=${encodeURIComponent(sp.session_id)}` : ""}`);
  if (!payment || payment.guardian_id !== user.id) {
    return <Notice tone="warning" title="Paiement introuvable"><Link href="/parent/credits" className="underline">Retour aux crédits</Link></Notice>;
  }
  // Sans attendre le webhook : relecture de la session Stripe (idempotent).
  if (payment.provider === "stripe" && payment.status !== "paid" && sp.session_id) {
    try {
      await reconcileCheckout(payment.id, sp.session_id);
      payment = (await db.from("payments").select("id, guardian_id, credits, amount_cents, status, provider, kind").eq("id", payment.id).single()).data!;
    } catch {
      /* le webhook prendra le relais */
    }
  }
  const { data: account } = await db.from("credit_accounts").select("available").eq("guardian_id", user.id).maybeSingle();

  return (
    <div className="mx-auto grid max-w-xl gap-6 py-6">
      {payment.status === "paid" ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Paiement reçu</h1>
          <p className="text-lg text-ink-2">
            {payment.credits} crédit{payment.credits > 1 ? "s" : ""} ajouté{payment.credits > 1 ? "s" : ""} ({formatPrice(payment.amount_cents)}). Solde disponible :{" "}
            <strong className="text-ink tnum">{account?.available ?? 0}</strong>.
          </p>
          <div className="flex flex-wrap gap-3">
            {next ? <ButtonLink href={next} size="lg">Revenir au créneau choisi</ButtonLink> : <ButtonLink href="/professeurs" size="lg">Trouver un prof</ButtonLink>}
            <ButtonLink href="/parent" variant="secondary" size="lg">Mon espace</ButtonLink>
          </div>
        </>
      ) : payment.status === "failed" || payment.status === "expired" ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Paiement non abouti</h1>
          <p className="text-ink-2">Aucun crédit n&apos;a été ajouté et rien n&apos;a été débité.</p>
          <ButtonLink href={`/parent/credits${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Réessayer</ButtonLink>
        </>
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Paiement en cours de confirmation</h1>
          <p className="text-ink-2">
            Certains moyens de paiement prennent quelques instants. Les crédits apparaissent dès la confirmation, et vous recevez une notification.
          </p>
          <AutoRefresh seconds={4} label="Vérification automatique toutes les 4 secondes" />
        </>
      )}
    </div>
  );
}
