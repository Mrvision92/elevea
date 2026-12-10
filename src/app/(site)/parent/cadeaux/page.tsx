import Link from "next/link";
import { nowMs } from "@/lib/clock";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { demoMode, siteUrl, stripeConfigured } from "@/lib/env";
import { reconcileCheckout } from "@/lib/payments";
import { coursesFor, creditsPerCourse, DEFAULT_GIFT_CARD_PACKS, parseCreditPacks } from "@/lib/pricing";
import { formatDate, formatPrice } from "@/lib/format";
import { PageHeader, Panel } from "@/components/space/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { Badge } from "@/components/ui/Badge";
import { AutoRefresh } from "@/components/space/AutoRefresh";
import { BuyGiftForm, CopyButton, RedeemForm, ReferralCodeForm } from "./GiftForms";

export const metadata: Metadata = { title: "Cadeaux et parrainage" };

const shortName = (p: { first_name: string; last_name: string } | null) =>
  p ? `${p.first_name}${p.last_name ? ` ${p.last_name.charAt(0)}.` : ""}` : "Une famille";

export default async function GiftsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["parent"], "/parent/cadeaux");
  const db = createAdminClient();
  const paymentId = /^[0-9a-f-]{36}$/.test(sp.paiement ?? "") ? sp.paiement! : null;

  // Retour de Stripe : relecture de la session sans attendre le webhook (idempotent).
  if (paymentId && sp.session_id && stripeConfigured) {
    try {
      await reconcileCheckout(paymentId, sp.session_id);
    } catch {
      /* le webhook prendra le relais */
    }
  }

  const [{ data: settings }, { data: me }, { data: referrals }, { data: mine }, { data: cards }, { count: paidCount }, payment] = await Promise.all([
    db.from("app_settings").select("credit_price_cents, gift_card_packs, course_minutes, referral_min_credits, referral_reward_credits, birthday_gift_credits").single(),
    db.from("profiles").select("referral_code").eq("id", user.id).single(),
    db.from("referrals").select("referred_id, created_at, rewarded_at, profiles!referrals_referred_id_fkey(first_name, last_name)").eq("referrer_id", user.id).order("created_at", { ascending: false }),
    db.from("referrals").select("referrer_id").eq("referred_id", user.id).maybeSingle(),
    db.from("gift_cards").select("id, code, credits, status, recipient_name, message, expires_at, redeemed_at, payment_id, created_at").eq("purchaser_id", user.id).neq("status", "pending").order("created_at", { ascending: false }).limit(50),
    db.from("payments").select("id", { count: "exact", head: true }).eq("guardian_id", user.id).eq("kind", "credits").in("status", ["paid", "partially_refunded", "refunded"]),
    paymentId
      ? db.from("payments").select("id, guardian_id, status, credits, amount_cents, kind").eq("id", paymentId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const perCourse = creditsPerCourse(settings?.course_minutes ?? 120);
  const packs = parseCreditPacks(settings?.gift_card_packs, DEFAULT_GIFT_CARD_PACKS);
  const base = settings?.credit_price_cents ?? 1500;
  const minCredits = settings?.referral_min_credits ?? 10;
  const reward = settings?.referral_reward_credits ?? 1;
  const birthday = settings?.birthday_gift_credits ?? 1;
  const provider = stripeConfigured ? "stripe" : demoMode ? "demo" : null;
  const code = me?.referral_code ?? "";
  const link = `${siteUrl}/p/${code}`;
  const earned = (referrals ?? []).filter((r) => r.rewarded_at).length * reward;
  const canEnterCode = !mine && !paidCount;
  const pay = payment.data && payment.data.guardian_id === user.id && payment.data.kind === "gift_card" ? payment.data : null;
  const shareText = `Je te recommande Elevea : des cours en ligne en groupe de 4 avec des profs certifiés. Inscris-toi avec mon lien : ${link}`;

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Cadeaux et parrainage"
        lead={`Offrez des heures de cours, parrainez une famille et gagnez des crédits. Et le jour de son anniversaire, chaque élève reçoit ${birthday > 1 ? `${birthday} crédits` : "1 crédit"} en cadeau.`}
      />

      {sp.annule ? <Notice tone="info" role="status">Paiement annulé : aucune carte n&apos;a été créée et rien n&apos;a été débité.</Notice> : null}
      {pay ? (
        pay.status === "paid" ? (
          <Notice tone="success" role="status" title="Votre carte cadeau est prête">
            Paiement reçu ({formatPrice(pay.amount_cents)}). Le code de la carte de {pay.credits} crédits est ci-dessous : copiez-le ou envoyez le lien.
          </Notice>
        ) : pay.status === "failed" || pay.status === "expired" ? (
          <Notice tone="warning" title="Paiement non abouti">Aucune carte n&apos;a été créée et rien n&apos;a été débité.</Notice>
        ) : (
          <Notice tone="info" title="Paiement en cours de confirmation">
            <span className="flex flex-col gap-2">
              Certains moyens de paiement prennent quelques instants. La carte apparaît dès la confirmation.
              <AutoRefresh seconds={4} label="Vérification automatique toutes les 4 secondes" />
            </span>
          </Notice>
        )
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        {/* ----------------------------------------------------------- Parrainage */}
        <section aria-labelledby="parrainage" className="relative overflow-hidden rounded-[var(--radius-card)] bg-[linear-gradient(150deg,#5a1ecb_0%,#7a36ea_55%,#9756f6_100%)] p-6 text-white md:p-8">
          <h2 id="parrainage" className="font-display text-2xl font-bold tracking-[-0.02em]">Parrainez une famille</h2>
          <p className="mt-2 max-w-xl text-white/85">
            Partagez votre lien. Quand une famille s&apos;inscrit avec lui et achète un pack d&apos;au moins {minCredits} crédits, vous recevez{" "}
            <strong className="text-white">{reward > 1 ? `${reward} crédits offerts` : "1 crédit offert"}</strong>.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="rounded-2xl bg-white/15 px-4 py-2 font-mono text-2xl font-bold tracking-[0.18em]" aria-label={`Votre code : ${code.split("").join(" ")}`}>
              {code}
            </span>
            <CopyButton text={code} label="Copier le code" />
          </div>
          <div className="mt-4 grid gap-2">
            <label htmlFor="referral-link" className="text-sm font-semibold text-white/80">Votre lien</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="referral-link" readOnly value={link} className="h-11 w-full min-w-0 rounded-xl bg-white px-3 text-sm text-ink sm:flex-1" />
              <CopyButton text={link} label="Copier le lien" size="md" />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm font-semibold">
              <a className="hit underline-offset-4 hover:underline" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
                Envoyer par WhatsApp
              </a>
              <a className="hit underline-offset-4 hover:underline" href={`mailto:?subject=${encodeURIComponent("Des cours en groupe de 4 avec Elevea")}&body=${encodeURIComponent(shareText)}`}>
                Envoyer par e-mail
              </a>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-5 tnum">
            <div>
              <dt className="text-sm text-white/75">Familles inscrites</dt>
              <dd className="font-display text-3xl font-bold">{referrals?.length ?? 0}</dd>
            </div>
            <div>
              <dt className="text-sm text-white/75">Crédits gagnés</dt>
              <dd className="font-display text-3xl font-bold">{earned}</dd>
            </div>
          </dl>
          {referrals?.length ? (
            <ul className="mt-4 grid gap-1.5 text-sm">
              {referrals.map((r) => (
                <li key={r.referred_id} className="flex justify-between gap-3">
                  <span>{shortName(r.profiles)}</span>
                  <span className="text-white/75">{r.rewarded_at ? `+${reward} crédit${reward > 1 ? "s" : ""}` : `inscrite, en attente d'un pack de ${minCredits}`}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {/* ------------------------------------------------- Carte reçue / code */}
        <div className="grid content-start gap-4">
          <Panel title="Vous avez reçu une carte cadeau ?" id="utiliser">
            <p className="mb-4 text-sm text-ink-2">Saisissez son code : les crédits s&apos;ajoutent tout de suite à votre solde.</p>
            <RedeemForm initialCode={sp.code} />
          </Panel>
          {canEnterCode ? (
            <Panel title="On vous a parrainé ?" id="code-parrain">
              <p className="mb-4 text-sm text-ink-2">Ajoutez le code de la famille qui vous a recommandé Elevea, avant votre premier achat de crédits.</p>
              <ReferralCodeForm />
            </Panel>
          ) : null}
          <Panel title="Anniversaires" id="anniversaires">
            <p className="text-sm text-ink-2">
              Le jour de son anniversaire, chaque élève qui a déjà suivi un cours reçoit {birthday > 1 ? `${birthday} crédits` : "1 crédit"} sur le solde familial.{" "}
              <Link href="/parent/enfants" className="font-semibold text-brand hover:underline">Ajouter les dates d&apos;anniversaire</Link>
            </p>
          </Panel>
        </div>
      </div>

      {/* ------------------------------------------------------- Offrir */}
      <Panel title="Offrir une carte cadeau" id="offrir">
        <p className="mb-5 max-w-2xl text-sm text-ink-2">
          Pour un anniversaire, une fête ou une session d&apos;examens : la famille qui reçoit la carte l&apos;ajoute à son compte et choisit ses cours. Valable 2 ans.
        </p>
        <BuyGiftForm packs={packs} basePriceCents={base} perCourse={perCourse} initialCredits={Number(sp.pack) || undefined} provider={provider} />
      </Panel>

      {/* -------------------------------------------------- Cartes achetées */}
      <Panel title="Vos cartes cadeaux" id="cartes">
        {cards?.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {cards.map((c) => {
              const expired = c.status === "active" && c.expires_at && Date.parse(c.expires_at) <= nowMs();
              const giftLink = `${siteUrl}/cadeau?code=${c.code}`;
              const mail = `Bonjour${c.recipient_name ? ` ${c.recipient_name}` : ""},\n\n${c.message ? `${c.message}\n\n` : ""}Je t'offre ${c.credits} crédits de cours Elevea (${coursesFor(c.credits, perCourse)} cours de ${perCourse} h en groupe de 4).\nCode : ${c.code}\nPour l'ajouter : ${giftLink}`;
              const fresh = pay?.id === c.payment_id;
              return (
                <li key={c.id} className={`grid gap-3 rounded-[22px] p-5 ring-1 ${fresh ? "bg-brand-soft/50 ring-2 ring-brand" : "bg-canvas ring-line"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-semibold text-ink">
                      Carte de {c.credits} crédits{c.recipient_name ? <span className="font-normal text-ink-2"> · pour {c.recipient_name}</span> : null}
                    </p>
                    {c.status === "redeemed" ? (
                      <Badge tone="success">Utilisée{c.redeemed_at ? ` le ${formatDate(c.redeemed_at)}` : ""}</Badge>
                    ) : c.status === "cancelled" ? (
                      <Badge tone="danger">Annulée</Badge>
                    ) : expired ? (
                      <Badge tone="warning">Expirée</Badge>
                    ) : (
                      <Badge tone="brand">Prête à offrir</Badge>
                    )}
                  </div>
                  {c.status === "active" && !expired ? (
                    <>
                      <p className="font-mono text-xl font-bold tracking-[0.14em] text-ink select-all">{c.code}</p>
                      {c.message ? <p className="text-sm text-ink-2 italic">« {c.message} »</p> : null}
                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={c.code} label="Copier le code" />
                        <CopyButton text={giftLink} label="Copier le lien" />
                        <a href={`mailto:?subject=${encodeURIComponent("Une carte cadeau Elevea pour toi")}&body=${encodeURIComponent(mail)}`} className="hit self-center px-2 text-sm font-semibold text-brand hover:underline">
                          Envoyer par e-mail
                        </a>
                      </div>
                      {c.expires_at ? <p className="text-xs text-muted">Valable jusqu&apos;au {formatDate(c.expires_at)}</p> : null}
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">Aucune carte pour l&apos;instant. Les cartes payées apparaissent ici avec leur code.</p>
        )}
      </Panel>
    </div>
  );
}
