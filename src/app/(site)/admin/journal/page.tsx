import Link from "next/link";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import { FilterTabs } from "@/components/admin/FilterTabs";
import { formatStamp, personName } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Journal · Administration", robots: { index: false } };

const PAGE = 50;
const prefixes = [
  ["payment", "Paiements"],
  ["refund", "Remboursements"],
  ["credit", "Crédits"],
  ["course", "Cours"],
  ["request", "Demandes"],
  ["teacher", "Professeurs"],
  ["review", "Avis"],
  ["student", "Élèves"],
  ["availability", "Disponibilités"],
  ["incident", "Signalements"],
  ["orientation", "Conseil"],
  ["email", "E-mails"],
] as const;

export default async function AdminJournal({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const prefix = prefixes.some(([p]) => p === sp.action) ? sp.action! : null;
  const db = createAdminClient();
  let q = db
    .from("audit_log")
    .select("id, action, entity, entity_id, data, created_at, profiles!audit_log_actor_id_fkey(first_name, last_name, email, role)", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (prefix) q = q.like("action", `${prefix}%`);
  const { data: rows, count } = await q;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const link = (p: number, a: string | null) => {
    const s = new URLSearchParams();
    if (a) s.set("action", a);
    if (p > 1) s.set("page", String(p));
    const qs = s.toString();
    return qs ? `/admin/journal?${qs}` : "/admin/journal";
  };

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <PageHeader title="Journal" lead={`Toutes les actions sensibles, de la plus récente à la plus ancienne. ${count ?? 0} entrée(s).`} />
      <FilterTabs
        label="Filtrer par type d'action"
        items={[{ href: link(1, null), label: "Tout", active: !prefix }, ...prefixes.map(([p, label]) => ({ href: link(1, p), label, active: prefix === p }))]}
      />
      {rows?.length ? (
        <ol className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line">
          {rows.map((r) => {
            const data = r.data && typeof r.data === "object" && !Array.isArray(r.data) && Object.keys(r.data).length ? JSON.stringify(r.data) : null;
            return (
              <li key={r.id} className="grid gap-1 px-4 py-3 text-sm md:grid-cols-[11rem_1fr] md:gap-4">
                <span className="text-muted tnum">{formatStamp(r.created_at)}</span>
                <span className="min-w-0">
                  <code className="rounded bg-surface px-1.5 py-0.5 text-[0.8125rem] font-semibold text-ink">{r.action}</code>
                  <span className="text-ink-2">
                    {" "}· {r.profiles ? `${personName(r.profiles)} (${r.profiles.role})` : "système"} · {r.entity}
                    {r.entity_id ? ` ${r.entity_id.slice(0, 8)}` : ""}
                  </span>
                  {data ? <span className="mt-0.5 block truncate font-mono text-xs text-muted" title={data}>{data}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title="Aucune entrée" />
      )}
      {pages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
          {page > 1 ? <Link href={link(page - 1, prefix)} className={buttonClass("secondary", "sm")}>← Plus récentes</Link> : <span />}
          <span className="text-sm text-muted tnum">Page {page} / {pages}</span>
          {page < pages ? <Link href={link(page + 1, prefix)} className={buttonClass("secondary", "sm")}>Plus anciennes →</Link> : <span />}
        </nav>
      ) : null}
    </div>
  );
}
