import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Flash } from "@/components/admin/Flash";
import { FilterTabs } from "@/components/admin/FilterTabs";
import { formatStamp } from "@/components/admin/labels";
import { setReviewVisibility } from "./actions";

export const metadata: Metadata = { title: "Avis · Administration", robots: { index: false } };

export default async function AdminReviews({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const filtre = sp.filtre === "masques" ? "masques" : sp.filtre === "visibles" ? "visibles" : "tous";
  const db = createAdminClient();
  let q = db
    .from("reviews")
    .select("id, rating, comment, author_label, is_visible, moderated_at, created_at, teacher_profiles(display_name, slug)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (filtre === "masques") q = q.eq("is_visible", false);
  if (filtre === "visibles") q = q.eq("is_visible", true);
  const { data: reviews } = await q;
  const here = `/admin/avis${filtre !== "tous" ? `?filtre=${filtre}` : ""}`;
  const tab = (f: string, label: string) => ({ href: f === "tous" ? "/admin/avis" : `/admin/avis?filtre=${f}`, label, active: filtre === f });

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <PageHeader
        title="Avis"
        lead="Seuls les parents et élèves d'un cours validé peuvent laisser un avis. Un avis masqué disparaît de la fiche et de la note moyenne ; il n'est jamais modifié."
      />
      <Flash sp={sp} />
      <FilterTabs label="Filtrer les avis" items={[tab("tous", "Tous"), tab("visibles", "Visibles"), tab("masques", "Masqués")]} />
      {reviews?.length ? (
        <ul className="grid gap-3">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink tnum" aria-label={`${r.rating} sur 5`}>
                    {"★".repeat(r.rating)}
                    <span className="text-line-strong">{"★".repeat(5 - r.rating)}</span>
                  </span>
                  <span className="text-sm text-ink-2">pour {r.teacher_profiles?.display_name ?? "—"}</span>
                  {r.is_visible ? <Badge tone="success">Visible</Badge> : <Badge tone="danger">Masqué</Badge>}
                </p>
                <span className="text-sm text-muted">
                  {r.author_label} · {formatStamp(r.created_at)}
                  {r.moderated_at ? ` · modéré le ${formatStamp(r.moderated_at)}` : ""}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-[0.9375rem] text-ink-2">{r.comment || <em className="text-muted">Sans commentaire</em>}</p>
              <form action={setReviewVisibility} className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-end">
                <input type="hidden" name="review" value={r.id} />
                <input type="hidden" name="visible" value={r.is_visible ? "false" : "true"} />
                <input type="hidden" name="return" value={here} />
                <Field id={`note-${r.id}`} name="note" maxLength={300} label="Motif (journal interne)" className="sm:flex-1" />
                <Button type="submit" size="sm" variant={r.is_visible ? "danger" : "secondary"}>{r.is_visible ? "Masquer" : "Rendre visible"}</Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Aucun avis" />
      )}
    </div>
  );
}
