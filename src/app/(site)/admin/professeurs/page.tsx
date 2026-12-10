import Link from "next/link";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { FilterTabs } from "@/components/admin/FilterTabs";
import { documentStatusLabel, formatStamp, personName, teacherStatusLabel, teacherStatusTone } from "@/components/admin/labels";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = { title: "Professeurs · Administration", robots: { index: false } };

const order = ["in_review", "changes_requested", "draft", "approved", "suspended"] as const;

export default async function AdminTeachers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const db = createAdminClient();
  const [{ data: teachers }, { data: docs }, ref] = await Promise.all([
    db
      .from("teacher_profiles")
      .select("user_id, slug, display_name, status, subject_ids, level_ids, city, experience_years, certification_title, submitted_at, approved_at, updated_at, profiles!inner(first_name, last_name, email, created_at)")
      .order("submitted_at", { ascending: true, nullsFirst: false }),
    db.from("teacher_documents").select("teacher_id, status"),
    getReference(),
  ]);
  const all = teacherSort(teachers ?? []);
  const counts = Object.fromEntries(order.map((s) => [s, all.filter((t) => t.status === s).length]));
  const statut = order.includes(sp.statut as (typeof order)[number]) ? sp.statut! : sp.statut === "tous" ? "tous" : counts.in_review ? "in_review" : "tous";
  const list = statut === "tous" ? all : all.filter((t) => t.status === statut);
  const docsBy = new Map<string, { pending: number; verified: number; rejected: number }>();
  for (const d of docs ?? []) {
    const v = docsBy.get(d.teacher_id) ?? { pending: 0, verified: 0, rejected: 0 };
    v[d.status as "pending" | "verified" | "rejected"]++;
    docsBy.set(d.teacher_id, v);
  }

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <PageHeader title="Professeurs" lead="Candidatures, pièces justificatives et fiches publiées. Une fiche n'est publiée qu'avec une certification vérifiée et encore valable." />
      <FilterTabs
        label="Filtrer par statut"
        items={[
          ...order.map((s) => ({ href: `/admin/professeurs?statut=${s}`, label: teacherStatusLabel[s]!, count: counts[s], active: statut === s })),
          { href: "/admin/professeurs?statut=tous", label: "Tous", count: all.length, active: statut === "tous" },
        ]}
      />
      {list.length ? (
        <ul className="grid gap-3">
          {list.map((t) => {
            const d = docsBy.get(t.user_id) ?? { pending: 0, verified: 0, rejected: 0 };
            const subjects = t.subject_ids.map((id) => ref.subjectById.get(id)?.name).filter(Boolean).join(", ");
            return (
              <li key={t.user_id}>
                <Link
                  href={`/admin/professeurs/${t.user_id}`}
                  className="grid gap-3 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line transition hover:ring-brand md:grid-cols-[1fr_auto] md:items-center"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{personName(t.profiles)}</span>
                      <Badge tone={teacherStatusTone[t.status]}>{teacherStatusLabel[t.status]}</Badge>
                    </span>
                    <span className="mt-1 block text-sm text-ink-2">
                      {t.certification_title || "Certification non renseignée"}
                      {t.experience_years !== null ? ` · ${t.experience_years} an(s) d'expérience` : ""}
                    </span>
                    <span className="mt-1 block truncate text-sm text-muted">
                      {subjects || "Matières non choisies"}
                      {t.city ? ` · ${t.city}` : ""} · <Email value={t.profiles.email} />
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-sm md:justify-end">
                    {d.pending ? <Badge tone="brand">{d.pending} pièce(s) {documentStatusLabel.pending!.toLowerCase()}</Badge> : null}
                    {d.verified ? <Badge tone="success">{d.verified} vérifiée(s)</Badge> : null}
                    {d.rejected ? <Badge tone="danger">{d.rejected} refusée(s)</Badge> : null}
                    <span className="text-muted">
                      {t.status === "approved" ? `Publié le ${formatStamp(t.approved_at)}` : t.submitted_at ? `Envoyé le ${formatStamp(t.submitted_at)}` : `Inscrit le ${formatStamp(t.profiles.created_at)}`}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Aucun professeur dans cette catégorie" />
      )}
    </div>
  );
}

function teacherSort<T extends { status: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => order.indexOf(a.status as (typeof order)[number]) - order.indexOf(b.status as (typeof order)[number]));
}
