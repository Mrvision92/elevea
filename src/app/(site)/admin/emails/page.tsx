import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { demoMode, smtpConfigured } from "@/lib/env";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Flash } from "@/components/admin/Flash";
import { FilterTabs } from "@/components/admin/FilterTabs";
import { emailStatusLabel, formatStamp } from "@/components/admin/labels";
import { retryEmail, sendPendingEmails } from "./actions";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = { title: "E-mails · Administration", robots: { index: false } };

const statuses = ["pending", "sending", "sent", "failed"] as const;

export default async function AdminEmails({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const statut = statuses.includes(sp.statut as (typeof statuses)[number]) ? (sp.statut as (typeof statuses)[number]) : "tous";
  const db = createAdminClient();
  let q = db
    .from("email_outbox")
    .select("id, to_email, subject, body_text, link_path, status, attempts, last_error, sent_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (statut !== "tous") q = q.eq("status", statut);
  const head = { count: "exact" as const, head: true };
  const [{ data: emails }, ...counts] = await Promise.all([q, ...statuses.map((s) => db.from("email_outbox").select("id", head).eq("status", s))]);
  const count = Object.fromEntries(statuses.map((s, i) => [s, counts[i]?.count ?? 0]));
  const here = `/admin/emails${statut !== "tous" ? `?statut=${statut}` : ""}`;
  const tab = (s: string, label: string, n?: number) => ({ href: s === "tous" ? "/admin/emails" : `/admin/emails?statut=${s}`, label, count: n, active: statut === s });

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <PageHeader
        title="E-mails"
        lead="Chaque notification importante (validation d'un cours, réponse d'un professeur, paiement) part aussi par e-mail via cette file d'envoi."
        actions={
          <form action={sendPendingEmails}>
            <input type="hidden" name="return" value={here} />
            <Button type="submit" size="sm" disabled={!count.pending}>Envoyer les e-mails en attente ({count.pending})</Button>
          </form>
        }
      />
      <Flash sp={sp} />
      {sp.ok === "emails" ? (
        <Notice tone="info" className="-mt-3">
          {sp.smtp === "0"
            ? "Aucun serveur SMTP configuré (SMTP_HOST) : les e-mails restent en attente."
            : `${sp.envoyes ?? 0} envoyé(s), ${sp.echecs ?? 0} en échec.`}
        </Notice>
      ) : null}
      {!smtpConfigured ? <Notice tone="warning">SMTP_HOST n&apos;est pas défini : les e-mails ne peuvent pas partir.</Notice> : null}
      {demoMode ? (
        <p className="text-sm text-ink-2">
          En local, les e-mails envoyés arrivent dans Mailpit :{" "}
          <a href="http://127.0.0.1:54324" target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">http://127.0.0.1:54324</a>
        </p>
      ) : null}
      <FilterTabs
        label="Statut des e-mails"
        items={[tab("tous", "Tous"), tab("pending", "En attente", count.pending), tab("failed", "Échecs", count.failed), tab("sent", "Envoyés", count.sent), tab("sending", "En cours", count.sending)]}
      />
      {emails?.length ? (
        <ul className="grid gap-3">
          {emails.map((e) => (
            <li key={e.id} className="rounded-[var(--radius-card)] bg-white p-4 ring-1 ring-line md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{e.subject}</p>
                  <p className="truncate text-sm text-ink-2">À : <Email value={e.to_email} /></p>
                </div>
                <Badge tone={e.status === "sent" ? "success" : e.status === "failed" ? "danger" : "brand"}>{emailStatusLabel[e.status] ?? e.status}</Badge>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-muted">Voir le texte</summary>
                <p className="mt-2 whitespace-pre-line text-sm text-ink-2">{e.body_text}</p>
                {e.link_path ? <p className="mt-1 text-sm text-muted">Lien : {e.link_path}</p> : null}
              </details>
              <p className="mt-2 text-sm text-muted">
                Créé le {formatStamp(e.created_at)}
                {e.sent_at ? ` · envoyé le ${formatStamp(e.sent_at)}` : ""} · {e.attempts} tentative(s)
                {e.last_error ? <span className="block text-danger">Erreur : {e.last_error}</span> : null}
              </p>
              {e.status === "failed" ? (
                <form action={retryEmail} className="mt-3">
                  <input type="hidden" name="email" value={e.id} />
                  <input type="hidden" name="return" value={here} />
                  <Button type="submit" size="sm" variant="secondary">Remettre en file d&apos;envoi</Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Aucun e-mail dans cette catégorie" />
      )}
    </div>
  );
}
