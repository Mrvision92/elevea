import Link from "next/link";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { m } from "@/i18n";
import { PageHeader, Panel } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select, TextArea } from "@/components/ui/Field";
import { Flash } from "@/components/admin/Flash";
import { formatStamp, incidentKindLabel, orientationStatusLabel, personName } from "@/components/admin/labels";
import { updateIncident, updateOrientation } from "./actions";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = { title: "Signalements · Administration", robots: { index: false } };

export default async function AdminFollowUp({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const db = createAdminClient();
  const [{ data: incidents }, { data: orientation }, ref] = await Promise.all([
    db
      .from("incidents")
      .select("id, course_id, kind, message, status, resolved_at, resolution_note, created_at, profiles!incidents_reporter_id_fkey(first_name, last_name, email, role), courses(starts_at, teacher_profiles(display_name))")
      .order("status", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(60),
    db.from("orientation_requests").select("*").order("created_at", { ascending: false }).limit(60),
    getReference(),
  ]);
  const order = { new: 0, in_progress: 1, closed: 2 } as Record<string, number>;
  const orient = [...(orientation ?? [])].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3));

  return (
    <div className="grid gap-8 [&>*]:min-w-0">
      <PageHeader title="Signalements et demandes de conseil" lead="Incidents signalés depuis la salle de cours et demandes d'orientation envoyées par les familles." />
      <Flash sp={sp} />

      <Panel title="Signalements" id="signalements">
        {incidents?.length ? (
          <ul className="grid gap-4">
            {incidents.map((i) => (
              <li key={i.id} className="rounded-2xl bg-surface p-4">
                <p className="flex flex-wrap items-center gap-2">
                  <Badge tone={i.status === "open" ? "warning" : "success"}>{i.status === "open" ? "Ouvert" : "Résolu"}</Badge>
                  <span className="font-semibold text-ink">{incidentKindLabel[i.kind] ?? i.kind}</span>
                  <span className="text-sm text-muted">{formatStamp(i.created_at)}</span>
                </p>
                <p className="mt-2 whitespace-pre-line text-[0.9375rem] text-ink">{i.message}</p>
                <p className="mt-1 text-sm text-muted">
                  Par {personName(i.profiles)} ({i.profiles?.email ?? "compte supprimé"})
                  {i.courses ? (
                    <>
                      {" "}· cours du {formatStamp(i.courses.starts_at)} avec {i.courses.teacher_profiles?.display_name ?? "—"} ·{" "}
                      <Link href={`/admin/cours?statut=tous&quand=tout`} className="text-brand hover:underline">voir les cours</Link>
                    </>
                  ) : null}
                </p>
                {i.resolution_note ? <p className="mt-1 text-sm text-ink-2">Résolution : {i.resolution_note}</p> : null}
                <form action={updateIncident} className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <input type="hidden" name="incident" value={i.id} />
                  <input type="hidden" name="status" value={i.status === "open" ? "resolved" : "open"} />
                  <TextArea id={`res-${i.id}`} name="note" rows={2} maxLength={1000} label={i.status === "open" ? "Note de résolution" : "Note"} defaultValue={i.resolution_note ?? ""} />
                  <Button type="submit" size="sm" variant={i.status === "open" ? "primary" : "secondary"}>{i.status === "open" ? "Marquer comme résolu" : "Rouvrir"}</Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">Aucun signalement.</p>
        )}
      </Panel>

      <section id="orientation" className="scroll-mt-24">
        <Panel title="Demandes de conseil" id="orientation-titre">
          {orient.length ? (
            <ul className="grid gap-4">
              {orient.map((o) => {
                const level = o.level_id ? ref.levelById.get(o.level_id) : null;
                return (
                  <li key={o.id} className="rounded-2xl bg-surface p-4">
                    <p className="flex flex-wrap items-center gap-2">
                      <Badge tone={o.status === "new" ? "brand" : o.status === "in_progress" ? "warning" : "success"}>{orientationStatusLabel[o.status]}</Badge>
                      <span className="font-semibold text-ink">{o.name}</span>
                      <a href={`mailto:${o.email}`} className="text-sm text-brand hover:underline"><Email value={o.email} /></a>
                      <span className="text-sm text-muted">{formatStamp(o.created_at)}</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {[level?.label, o.community ? m.communitiesShort[o.community] : null].filter(Boolean).join(" · ") || "Année non précisée"}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-[0.9375rem] text-ink">{o.message}</p>
                    <form action={updateOrientation} className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-[11rem_1fr_auto] sm:items-end">
                      <input type="hidden" name="request" value={o.id} />
                      <Select id={`st-${o.id}`} name="status" label="Statut" defaultValue={o.status === "new" ? "in_progress" : o.status}>
                        <option value="new">Nouvelle</option>
                        <option value="in_progress">En cours</option>
                        <option value="closed">Traitée</option>
                      </Select>
                      <TextArea id={`on-${o.id}`} name="note" rows={2} maxLength={1000} label="Note interne" defaultValue={o.note ?? ""} placeholder="Ex. : proposé le créneau de Claire D. samedi 9 h" />
                      <Button type="submit" size="sm" variant="secondary">Enregistrer</Button>
                    </form>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-ink-2">Aucune demande de conseil.</p>
          )}
        </Panel>
      </section>
    </div>
  );
}
