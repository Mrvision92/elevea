import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCreditBalance } from "@/lib/family";
import { createAdminClient } from "@/lib/supabase/admin";
import { demoMode, stripeConfigured } from "@/lib/env";
import { methodLabel } from "@/lib/payments";
import { coursesFor, creditsPerCourse, parseCreditPacks } from "@/lib/pricing";
import { safeNext } from "@/lib/safe-next";
import { formatDateTime, formatPrice } from "@/lib/format";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { Badge } from "@/components/ui/Badge";
import { BuyForm } from "./BuyForm";
import { RedeemForm } from "../cadeaux/GiftForms";
import { cartLabel } from "@/lib/shop";

export const metadata: Metadata = { title: "Crédits" };

const paymentStatus: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  created: { label: "Commencé", tone: "neutral" },
  pending: { label: "En attente", tone: "warning" },
  paid: { label: "Payé", tone: "success" },
  failed: { label: "Échoué", tone: "danger" },
  expired: { label: "Abandonné", tone: "neutral" },
  refunded: { label: "Remboursé", tone: "neutral" },
  partially_refunded: { label: "Remboursé en partie", tone: "neutral" },
};

const ledgerLabel: Record<string, string> = {
  purchase: "Achat",
  reserve: "Réservé par une demande",
  release: "Réservation rendue",
  debit: "Cours validé",
  refund_credit: "Crédits rendus",
  refund_money: "Remboursé",
  refund_reversal: "Remboursement annulé",
  adjust: "Ajustement",
  gift_card: "Carte cadeau",
  referral: "Parrainage",
  birthday: "Cadeau d'anniversaire",
};

export default async function CreditsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["parent"], "/parent/credits");
  const db = createAdminClient();
  const [balance, { data: settings }, { data: payments }, { data: ledger }] = await Promise.all([
    getCreditBalance(user),
    db.from("app_settings").select("credit_price_cents, credit_packs, course_minutes").single(),
    db.from("payments").select("id, credits, amount_cents, provider, method, status, refunded_credits, created_at, paid_at, kind, products(title)").eq("guardian_id", user.id).neq("status", "created").order("created_at", { ascending: false }).limit(30),
    db.from("credit_ledger").select("id, kind, delta_available, delta_reserved, note, created_at").eq("guardian_id", user.id).order("created_at", { ascending: false }).limit(40),
  ]);
  const unit = settings?.credit_price_cents ?? 1500;
  const packs = parseCreditPacks(settings?.credit_packs);
  const minutes = settings?.course_minutes ?? 120;
  const perCourse = creditsPerCourse(minutes);
  const provider = stripeConfigured ? "stripe" : demoMode ? "demo" : null;
  const next = safeNext(sp.next, "");

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Crédits"
        lead={`1 crédit = 1 heure de cours. Un cours en ligne de ${minutes / 60} h en groupe de 4 utilise ${perCourse} crédits : ${formatPrice(unit)} l'heure à l'unité, moins cher par pack. Les crédits sont réservés à la demande et débités seulement si le cours est validé.`}
      />
      {sp.annule ? <Notice tone="info" role="status">Paiement annulé : rien n&apos;a été débité.</Notice> : null}
      <div className="grid gap-4">
        <section aria-labelledby="solde" className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 rounded-[var(--radius-card)] bg-ink px-6 py-5 text-white md:px-8">
          <div>
            <h2 id="solde" className="text-sm font-semibold text-white/70">Solde familial</h2>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-5xl font-bold tracking-tight tnum">{balance.available}</span>
              <span className="text-white/80">crédit{balance.available > 1 ? "s" : ""} disponible{balance.available > 1 ? "s" : ""}</span>
            </p>
            <p className="mt-1 text-sm text-white/70 tnum">
              {coursesFor(balance.available, perCourse) > 0
                ? `De quoi suivre ${coursesFor(balance.available, perCourse)} cours de ${minutes / 60} h.`
                : `Il faut ${perCourse} crédits pour un cours de ${minutes / 60} h.`}
            </p>
          </div>
          <p className="text-sm text-white/70">
            Réservés par des demandes : <span className="font-semibold text-white tnum">{balance.reserved}</span>
          </p>
        </section>
        <Panel title="Acheter des crédits" id="acheter">
          <BuyForm packs={packs} basePriceCents={unit} perCourse={perCourse} initialCredits={Number(sp.pack) || undefined} next={next || undefined} provider={provider} />
        </Panel>
        <Panel title="Une carte cadeau à utiliser ?" id="carte-cadeau">
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr] lg:items-end">
            <RedeemForm initialCode={sp.code} />
            <p className="text-sm text-ink-2 lg:pb-3">
              Envie d&apos;offrir des cours ou de parrainer une famille ?{" "}
              <Link href="/parent/cadeaux" className="font-semibold text-brand hover:underline">Cadeaux et parrainage</Link>
            </p>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Paiements" id="paiements">
          {payments?.length ? (
            <ul className="divide-y divide-line">
              {payments.map((p) => {
                const st = paymentStatus[p.status] ?? { label: p.status, tone: "neutral" as const };
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <span>
                      <span className="block font-semibold text-ink tnum">{p.kind === "product" ? cartLabel(p.products) : p.kind === "gift_card" ? `Carte cadeau ${p.credits} crédits` : `${p.credits} crédit${p.credits > 1 ? "s" : ""}`} · {formatPrice(p.amount_cents)}</span>
                      <span className="text-sm text-muted tnum">{formatDateTime(p.paid_at ?? p.created_at)} · {p.provider === "demo" ? "simulé" : methodLabel(p.method)}{p.refunded_credits && p.kind === "credits" ? ` · ${p.refunded_credits} remboursé(s)` : ""}</span>
                    </span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="Aucun paiement" />
          )}
        </Panel>
        <Panel title="Mouvements de crédits" id="mouvements">
          {ledger?.length ? (
            <ul className="divide-y divide-line">
              {ledger.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>
                    <span className="block font-medium text-ink">{ledgerLabel[l.kind] ?? l.kind}</span>
                    <span className="text-muted tnum">{formatDateTime(l.created_at)}{l.note ? ` · ${l.note}` : ""}</span>
                  </span>
                  <span className="shrink-0 text-right font-semibold tnum">
                    {l.delta_available ? <span className={l.delta_available > 0 ? "text-success" : "text-ink"}>{l.delta_available > 0 ? "+" : ""}{l.delta_available} dispo.</span> : null}
                    {l.delta_reserved ? <span className="block text-xs font-normal text-muted">{l.delta_reserved > 0 ? "+" : ""}{l.delta_reserved} réservé</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Aucun mouvement" />
          )}
        </Panel>
      </div>
    </div>
  );
}
