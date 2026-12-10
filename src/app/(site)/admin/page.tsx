import Link from "next/link";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import { PageHeader, Panel } from "@/components/space/PageHeader";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Flash } from "@/components/admin/Flash";
import { Stat } from "@/components/admin/Stat";
import { runMaintenance } from "./actions";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminHome({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const db = createAdminClient();
  const now = new Date();
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString();
  const since30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const head = { count: "exact" as const, head: true };

  const [review, changes, pendingReq, forming7, confirmed7, paid30, incidents, orientation, mailPending, mailFailed, unverifiedDocs] = await Promise.all([
    db.from("teacher_profiles").select("user_id", head).eq("status", "in_review"),
    db.from("teacher_profiles").select("user_id", head).eq("status", "changes_requested"),
    db.from("course_requests").select("id", head).eq("status", "pending"),
    db.from("courses").select("id", head).eq("status", "forming").gte("starts_at", now.toISOString()).lte("starts_at", in7),
    db.from("courses").select("id", head).eq("status", "confirmed").gte("starts_at", now.toISOString()).lte("starts_at", in7),
    db.from("payments").select("amount_cents, credits").in("status", ["paid", "partially_refunded", "refunded"]).gte("paid_at", since30),
    db.from("incidents").select("id", head).eq("status", "open"),
    db.from("orientation_requests").select("id", head).eq("status", "new"),
    db.from("email_outbox").select("id", head).eq("status", "pending"),
    db.from("email_outbox").select("id", head).eq("status", "failed"),
    db.from("teacher_documents").select("id", head).eq("status", "pending"),
  ]);
  const paidRows = paid30.data ?? [];
  const paidSum = paidRows.reduce((s, p) => s + p.amount_cents, 0);
  const paidCredits = paidRows.reduce((s, p) => s + p.credits, 0);

  const todo = [
    { n: review.count ?? 0, label: "candidature(s) de professeur à vérifier", href: "/admin/professeurs?statut=in_review" },
    { n: unverifiedDocs.count ?? 0, label: "pièce(s) justificative(s) en attente", href: "/admin/professeurs?statut=in_review" },
    { n: incidents.count ?? 0, label: "signalement(s) ouvert(s)", href: "/admin/suivi" },
    { n: orientation.count ?? 0, label: "demande(s) de conseil nouvelle(s)", href: "/admin/suivi#orientation" },
    { n: mailFailed.count ?? 0, label: "e-mail(s) en échec", href: "/admin/emails?statut=failed" },
    { n: mailPending.count ?? 0, label: "e-mail(s) en attente d'envoi", href: "/admin/emails?statut=pending" },
  ].filter((t) => t.n > 0);

  const maintenance = typeof sp.m === "string" ? sp.m.split("-").map(Number) : null;

  return (
    <div className="grid gap-8 [&>*]:min-w-0">
      <PageHeader
        title="Vue d'ensemble"
        lead="Chiffres calculés en direct depuis la base. Rien n'est estimé."
        actions={
          <form action={runMaintenance}>
            <Button type="submit" variant="secondary" size="sm">Lancer la maintenance</Button>
          </form>
        }
      />
      <div>
        <Flash sp={sp} />
        {maintenance && maintenance.length === 4 ? (
          <Notice tone="info" className="-mt-3 mb-2">
            Groupes incomplets annulés à l&apos;échéance : <strong className="tnum">{maintenance[0]}</strong> · créneaux libres expirés retirés :{" "}
            <strong className="tnum">{maintenance[1]}</strong> · cours clôturés : <strong className="tnum">{maintenance[2]}</strong> · créneaux régénérés :{" "}
            <strong>{maintenance[3] ? "oui" : "non (déjà fait il y a moins de 30 min)"}</strong>
          </Notice>
        ) : null}
      </div>

      <section aria-labelledby="chiffres" className="grid gap-3">
        <h2 id="chiffres" className="sr-only">Chiffres</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Candidatures à vérifier" value={review.count ?? 0} href="/admin/professeurs?statut=in_review" highlight={(review.count ?? 0) > 0} hint={changes.count ? `${changes.count} en attente de compléments` : undefined} />
          <Stat label="Demandes en attente d'un prof" value={pendingReq.count ?? 0} href="/admin/cours?statut=forming" />
          <Stat label="Cours dans les 7 jours" value={(confirmed7.count ?? 0) + (forming7.count ?? 0)} href="/admin/cours?quand=avenir" hint={`${confirmed7.count ?? 0} validé(s) · ${forming7.count ?? 0} en formation`} />
          <Stat label="Encaissé sur 30 jours" value={formatPrice(paidSum)} href="/admin/paiements" hint={`${paidRows.length} paiement(s) · ${paidCredits} crédit(s)`} />
          <Stat label="Signalements ouverts" value={incidents.count ?? 0} href="/admin/suivi" highlight={(incidents.count ?? 0) > 0} />
          <Stat label="Demandes de conseil" value={orientation.count ?? 0} href="/admin/suivi#orientation" hint="nouvelles" />
          <Stat label="E-mails en attente" value={mailPending.count ?? 0} href="/admin/emails?statut=pending" />
          <Stat label="E-mails en échec" value={mailFailed.count ?? 0} href="/admin/emails?statut=failed" highlight={(mailFailed.count ?? 0) > 0} />
        </div>
      </section>

      <Panel title="À traiter" id="a-traiter">
        {todo.length ? (
          <ul className="divide-y divide-line">
            {todo.map((t) => (
              <li key={t.href + t.label}>
                <Link href={t.href} className="flex items-center justify-between gap-4 py-3 text-[0.9375rem] hover:text-brand">
                  <span>
                    <strong className="tnum">{t.n}</strong> {t.label}
                  </span>
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">Rien en attente pour l&apos;instant.</p>
        )}
      </Panel>

      <p className="text-sm text-muted">
        La maintenance annule les groupes incomplets à l&apos;échéance (crédits libérés), retire les créneaux libres expirés, clôture les cours terminés et
        régénère les créneaux depuis les disponibilités (au plus toutes les 30 minutes). Elle tourne aussi via la tâche planifiée <code>/api/cron</code>.
      </p>
    </div>
  );
}
