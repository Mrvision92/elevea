import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import { methodLabel } from "@/lib/payments";
import { stripeConfigured } from "@/lib/env";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Flash } from "@/components/admin/Flash";
import { FilterTabs } from "@/components/admin/FilterTabs";
import {
  formatStamp,
  ledgerKindLabel,
  paymentStatusLabel,
  paymentStatusTone,
  personName,
  refundReasonLabel,
  refundStatusLabel,
} from "@/components/admin/labels";
import { adminAdjustCredits, adminRefundPayment } from "./actions";
import { Email } from "@/components/ui/Email";
import { cartLabel } from "@/lib/shop";

export const metadata: Metadata = { title: "Paiements · Administration", robots: { index: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;
const filters = { paid: ["paid"], refunds: ["partially_refunded", "refunded"], pending: ["created", "pending"], failed: ["failed", "expired"] } as const;

export default async function AdminPayments({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const statut = typeof sp.statut === "string" && sp.statut in filters ? (sp.statut as keyof typeof filters) : "tous";
  const db = createAdminClient();
  let pq = db
    .from("payments")
    .select("id, guardian_id, credits, unit_price_cents, amount_cents, provider, provider_payment_id, method, status, refunded_credits, failure_reason, paid_at, created_at, kind, gift_cards(status, code), products(title), profiles!payments_guardian_id_fkey(first_name, last_name, email)")
    .order("created_at", { ascending: false })
    .limit(60);
  if (statut !== "tous") pq = pq.in("status", [...filters[statut]]);
  const [{ data: payments }, { data: refunds }, { data: accounts }, { data: ledger }] = await Promise.all([
    pq,
    db
      .from("refunds")
      .select("id, payment_id, credits, amount_cents, reason, status, provider_refund_id, failure_reason, created_at, payments!inner(profiles!payments_guardian_id_fkey(first_name, last_name, email))")
      .order("created_at", { ascending: false })
      .limit(30),
    db.from("credit_accounts").select("guardian_id, available, reserved, updated_at, profiles!credit_accounts_guardian_id_fkey(first_name, last_name, email)").order("updated_at", { ascending: false }).limit(60),
    db
      .from("credit_ledger")
      .select("id, kind, delta_available, delta_reserved, note, created_at, profiles!credit_ledger_guardian_id_fkey(first_name, last_name, email)")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const here = `/admin/paiements${statut !== "tous" ? `?statut=${statut}` : ""}`;
  const tab = (s: string, label: string) => ({ href: s === "tous" ? "/admin/paiements" : `/admin/paiements?statut=${s}`, label, active: statut === s });
  const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

  return (
    <div className="grid gap-8 [&>*]:min-w-0">
      <PageHeader
        title="Paiements et crédits"
        lead={
          <>
            Achats de crédits ({stripeConfigured ? "Stripe, mode configuré par les clés" : "paiement simulé : aucune clé Stripe"}), remboursements et soldes des familles. Seuls
            les crédits encore disponibles se remboursent en argent ; un crédit débité se rend depuis la page Cours.
          </>
        }
      />
      <Flash sp={sp} />

      <section aria-labelledby="achats" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="achats" className="text-xl font-semibold text-ink">Achats</h2>
          <FilterTabs label="Statut des paiements" items={[tab("tous", "Tous"), tab("paid", "Payés"), tab("refunds", "Remboursés"), tab("pending", "En cours"), tab("failed", "Échoués")]} />
        </div>
        {payments?.length ? (
          <ul className="grid gap-3">
            {payments.map((p) => {
              const gift = p.kind === "gift_card" ? p.gift_cards : null;
              const refundable =
                (p.status === "paid" || p.status === "partially_refunded") && p.credits - p.refunded_credits > 0 && (!gift || gift.status === "active");
              return (
                <li key={p.id} className="rounded-[var(--radius-card)] bg-white p-4 ring-1 ring-line md:p-5">
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-semibold text-ink tnum">{formatPrice(p.amount_cents, { forceDecimals: true })}</span>
                        <span className="text-ink-2 tnum">· {p.kind === "product" ? cartLabel(p.products, "produit") : gift ? `carte cadeau ${p.credits} crédits` : `${p.credits} crédit${p.credits > 1 ? "s" : ""}`}</span>
                        {gift ? <Badge tone="brand">{gift.status === "active" ? "Carte non utilisée" : gift.status === "redeemed" ? "Carte utilisée" : gift.status === "cancelled" ? "Carte annulée" : "Carte en attente"}</Badge> : null}
                        <Badge tone={paymentStatusTone[p.status]}>{paymentStatusLabel[p.status]}</Badge>
                        <Badge tone="outline">{p.provider === "stripe" ? "Stripe" : "Simulé"}</Badge>
                      </p>
                      <p className="mt-1 truncate text-sm text-ink-2">
                        {personName(p.profiles)} · <Email value={p.profiles?.email} />
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        Créé le {formatStamp(p.created_at)}
                        {p.paid_at ? ` · payé le ${formatStamp(p.paid_at)}` : ""} · {methodLabel(p.method)}
                        {p.refunded_credits ? ` · ${p.refunded_credits} crédit(s) remboursé(s)` : ""}
                        {p.failure_reason ? ` · ${p.failure_reason}` : ""}
                      </p>
                    </div>
                    {refundable ? (
                      <details className="sm:justify-self-end">
                        <summary className="cursor-pointer text-sm font-semibold text-brand">Rembourser</summary>
                        <form action={adminRefundPayment} className="mt-3 grid gap-3 sm:w-80">
                          <input type="hidden" name="payment" value={p.id} />
                          <input type="hidden" name="key" value={randomUUID()} />
                          <input type="hidden" name="return" value={here} />
                          {p.kind === "product" ? (
                            <>
                              <input type="hidden" name="credits" value={p.credits} />
                              <p className="text-sm text-ink-2">
                                Remboursement complet : la famille perd l&apos;accès {p.products.length > 1 ? `aux ${p.products.length} produits de ce panier` : "à ce produit"}.
                              </p>
                            </>
                          ) : gift ? (
                            <>
                              <input type="hidden" name="credits" value={p.credits} />
                              <p className="text-sm text-ink-2">Carte non utilisée : remboursement complet, la carte est annulée et son code ne fonctionne plus.</p>
                            </>
                          ) : (
                            <Field
                              id={`credits-${p.id}`}
                              name="credits"
                              type="number"
                              min={1}
                              max={p.credits - p.refunded_credits}
                              defaultValue={p.credits - p.refunded_credits}
                              required
                              label="Crédits non utilisés à rembourser"
                              hint={`${formatPrice(p.unit_price_cents)} / crédit`}
                            />
                          )}
                          <Select id={`reason-${p.id}`} name="reason" label="Motif" defaultValue="requested_by_customer">
                            {Object.entries(refundReasonLabel).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </Select>
                          <label className="flex items-start gap-2 text-sm text-ink-2">
                            <input type="checkbox" name="confirm" required className="mt-0.5 size-4" />
                            {p.provider === "stripe" ? "Je confirme le remboursement sur le moyen de paiement d'origine (Stripe)." : "Je confirme le remboursement (simulé)."}
                          </label>
                          <Button type="submit" size="sm" variant="secondary">Rembourser</Button>
                        </form>
                      </details>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Aucun paiement" />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Remboursements" id="remboursements">
          {refunds?.length ? (
            <ul className="divide-y divide-line text-sm">
              {refunds.map((r) => (
                <li key={r.id} className="py-3">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong className="text-ink tnum">{formatPrice(r.amount_cents, { forceDecimals: true })}</strong>
                    <span className="text-ink-2">· {r.credits} crédit(s)</span>
                    <Badge tone={r.status === "succeeded" ? "success" : r.status === "failed" ? "danger" : "brand"}>{refundStatusLabel[r.status]}</Badge>
                  </p>
                  <p className="mt-0.5 text-muted">
                    {personName(r.payments?.profiles)} · {refundReasonLabel[r.reason]} · {formatStamp(r.created_at)}
                    {r.failure_reason ? ` · ${r.failure_reason}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">Aucun remboursement.</p>
          )}
        </Panel>

        <Panel title="Ajuster un solde" id="ajuster">
          <form action={adminAdjustCredits} className="grid gap-4">
            <input type="hidden" name="return" value={here} />
            <Field id="adj-email" name="email" type="email" required label="E-mail du parent" autoComplete="off" />
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
              <Field id="adj-delta" name="delta" type="number" min={-50} max={50} required label="Crédits" hint="ex. 1 ou -1" />
              <Field id="adj-note" name="note" required minLength={3} maxLength={300} label="Motif (journalisé)" placeholder="Ex. : geste commercial" />
            </div>
            <Button type="submit" variant="secondary" className="justify-self-start">Enregistrer l&apos;ajustement</Button>
            <p className="text-sm text-muted">Agit sur le solde disponible. L&apos;écriture apparaît dans le grand livre et le journal.</p>
          </form>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Soldes des familles" id="soldes">
          {accounts?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[22rem] text-sm">
                <caption className="sr-only">Solde disponible et réservé par compte parent</caption>
                <thead>
                  <tr className="text-left text-muted">
                    <th scope="col" className="py-2 pr-3 font-semibold">Parent</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">Disponible</th>
                    <th scope="col" className="py-2 text-right font-semibold">Réservé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {accounts.map((a) => (
                    <tr key={a.guardian_id}>
                      <td className="py-2 pr-3">
                        <span className="block font-medium text-ink">{personName(a.profiles)}</span>
                        <span className="block text-muted"><Email value={a.profiles?.email} /></span>
                      </td>
                      <td className="py-2 pr-3 text-right font-semibold text-ink tnum">{a.available}</td>
                      <td className="py-2 text-right text-ink-2 tnum">{a.reserved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-ink-2">Aucun compte famille.</p>
          )}
        </Panel>

        <Panel title="Derniers mouvements de crédits" id="grand-livre">
          {ledger?.length ? (
            <ul className="divide-y divide-line text-sm">
              {ledger.map((l) => (
                <li key={l.id} className="grid grid-cols-[1fr_auto] gap-2 py-2.5">
                  <span className="min-w-0">
                    <span className="font-medium text-ink">{ledgerKindLabel[l.kind]}</span>
                    <span className="text-ink-2"> · {personName(l.profiles)}</span>
                    <span className="block truncate text-muted">
                      {formatStamp(l.created_at)}
                      {l.note ? ` · ${l.note}` : ""}
                    </span>
                  </span>
                  <span className="text-right text-xs text-ink-2 tnum">
                    dispo {signed(l.delta_available)}
                    <span className="block">réservé {signed(l.delta_reserved)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">Aucun mouvement.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
