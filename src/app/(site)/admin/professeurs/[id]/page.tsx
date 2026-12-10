import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Select, TextArea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Flash } from "@/components/admin/Flash";
import {
  documentKindLabel,
  documentStatusLabel,
  formatDay,
  formatStamp,
  missingLabel,
  personName,
  teacherStatusLabel,
  teacherStatusTone,
} from "@/components/admin/labels";
import { decideTeacher, reviewDocument } from "../actions";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = { title: "Candidature professeur · Administration", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminTeacher({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = createAdminClient();
  const [{ data: t }, { data: docs }, { data: missing }, { data: windows }, { data: stats }, ref] = await Promise.all([
    db.from("teacher_profiles").select("*, profiles!inner(first_name, last_name, email, phone, created_at)").eq("user_id", id).maybeSingle(),
    db.from("teacher_documents").select("*").eq("teacher_id", id).order("created_at", { ascending: false }),
    db.rpc("teacher_application_missing", { p_teacher: id }),
    db.from("teacher_availability").select("weekday, start_time, end_time").eq("teacher_id", id).order("weekday").order("start_time"),
    db.from("courses").select("status").eq("teacher_id", id).in("status", ["forming", "confirmed", "completed", "cancelled"]),
    getReference(),
  ]);
  if (!t) notFound();

  // Liens signés de courte durée : la pièce n'est jamais publique.
  const signed = new Map<string, string>();
  await Promise.all(
    (docs ?? []).map(async (d) => {
      const { data } = await db.storage.from("justificatifs").createSignedUrl(d.storage_path, 300);
      if (data?.signedUrl) signed.set(d.id, data.signedUrl);
    }),
  );

  const today = new Date().toISOString().slice(0, 10);
  const validCert = (docs ?? []).some((d) => d.kind === "certification" && d.status === "verified" && (!d.valid_until || d.valid_until >= today));
  const missingList = (missing ?? []) as string[];
  const region = t.region_id ? ref.regionById.get(t.region_id) : null;
  const courseCounts = (stats ?? []).reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {});
  const weekdays = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
  const canPublish = t.status === "in_review" || t.status === "changes_requested" || t.status === "draft";

  return (
    <div className="grid gap-8 [&>*]:min-w-0">
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/admin/professeurs" className="hover:text-ink">Professeurs</Link>
        <span aria-hidden> / </span>
        <span className="text-ink">{personName(t.profiles)}</span>
      </nav>
      <PageHeader
        title={personName(t.profiles)}
        eyebrow={<Badge tone={teacherStatusTone[t.status]}>{teacherStatusLabel[t.status]}</Badge>}
        lead={
          <>
            <Email value={t.profiles.email} />
            {t.profiles.phone ? ` · ${t.profiles.phone}` : ""} · inscrit le {formatStamp(t.profiles.created_at)}
            {t.submitted_at ? ` · envoyé le ${formatStamp(t.submitted_at)}` : ""}
          </>
        }
        actions={
          t.status === "approved" && t.slug ? (
            <Link href={`/professeurs/${t.slug}`} className="text-sm font-semibold text-brand hover:underline">Voir la fiche publique →</Link>
          ) : null
        }
      />
      <div>
        <Flash sp={sp} />
        {t.review_note ? (
          <Notice tone="info" title="Dernier message envoyé au professeur">{t.review_note}</Notice>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 [&>*]:min-w-0">
        <div className="grid gap-6 lg:col-span-7 [&>*]:min-w-0">
          <Panel title="Pièces justificatives" id="pieces">
            {docs?.length ? (
              <ul className="grid gap-4">
                {docs.map((d) => {
                  const expired = d.valid_until && d.valid_until < today;
                  return (
                    <li key={d.id} className="rounded-2xl bg-surface p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">
                            {documentKindLabel[d.kind] ?? d.kind} · {d.label}
                          </p>
                          <p className="mt-0.5 text-sm text-muted">
                            Déposée le {formatStamp(d.created_at)} · {d.mime ?? "type inconnu"}
                            {d.size_bytes ? ` · ${Math.round(d.size_bytes / 1024)} Ko` : ""}
                          </p>
                          <p className="mt-1 text-sm text-ink-2">
                            {d.valid_until ? `Valable jusqu'au ${formatDay(d.valid_until)}` : "Sans date de fin"}
                            {expired ? <strong className="text-danger"> · expirée</strong> : null}
                            {d.verified_at ? ` · revue le ${formatStamp(d.verified_at)}` : ""}
                          </p>
                          {d.review_note ? <p className="mt-1 text-sm text-ink-2">Note : {d.review_note}</p> : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={d.status === "verified" ? "success" : d.status === "rejected" ? "danger" : "brand"}>{documentStatusLabel[d.status]}</Badge>
                          {signed.get(d.id) ? (
                            <a href={signed.get(d.id)} target="_blank" rel="noreferrer noopener" className="text-sm font-semibold text-brand hover:underline">
                              Ouvrir la pièce<span className="sr-only"> (nouvel onglet, lien valable 5 minutes)</span>
                            </a>
                          ) : (
                            <span className="text-sm text-danger">Fichier introuvable</span>
                          )}
                        </div>
                      </div>
                      <form action={reviewDocument} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[10rem_10rem_1fr] sm:items-end">
                        <input type="hidden" name="document" value={d.id} />
                        <input type="hidden" name="teacher" value={id} />
                        <Select id={`status-${d.id}`} name="status" label="Décision" defaultValue={d.status === "pending" ? "verified" : d.status}>
                          <option value="verified">Vérifiée</option>
                          <option value="rejected">Refusée</option>
                          <option value="pending">À vérifier</option>
                        </Select>
                        <Field id={`valid-${d.id}`} name="valid_until" type="date" label="Valable jusqu'au" defaultValue={d.valid_until ?? ""} />
                        <Field id={`note-${d.id}`} name="note" maxLength={300} label="Note interne" placeholder="Ex. : nom et établissement contrôlés" defaultValue={d.review_note ?? ""} />
                        <Button type="submit" size="sm" variant="secondary" className="sm:col-span-3 sm:justify-self-start">Enregistrer la décision</Button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState title="Aucune pièce déposée" />
            )}
          </Panel>

          <Panel title="Expérience et certification" id="experience">
            <dl className="grid gap-4 text-[0.9375rem] sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-muted">Certification déclarée</dt>
                <dd className="mt-1 text-ink">
                  {t.certification_title || "—"}
                  {t.certification_issuer ? `, ${t.certification_issuer}` : ""}
                  {t.certification_year ? ` (${t.certification_year})` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-muted">Années d&apos;enseignement</dt>
                <dd className="mt-1 text-ink tnum">{t.experience_years ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-muted">Expérience décrite</dt>
                <dd className="mt-1 whitespace-pre-line text-ink-2">{t.experience || "—"}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Fiche" id="fiche">
            <dl className="grid gap-4 text-[0.9375rem] sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-muted">Nom affiché</dt>
                <dd className="mt-1 text-ink">{t.display_name || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-muted">Lieu</dt>
                <dd className="mt-1 text-ink">{[t.city, region?.name].filter(Boolean).join(" · ") || "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-muted">Accroche</dt>
                <dd className="mt-1 text-ink">{t.headline || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-muted">Matières</dt>
                <dd className="mt-1 text-ink">{t.subject_ids.map((s) => ref.subjectById.get(s)?.name).filter(Boolean).join(", ") || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-muted">Années</dt>
                <dd className="mt-1 text-ink">{t.level_ids.map((l) => ref.levelById.get(l)?.label).filter(Boolean).join(", ") || "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-muted">Présentation</dt>
                <dd className="mt-1 whitespace-pre-line text-ink-2">{t.bio || "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-muted">Disponibilités hebdomadaires</dt>
                <dd className="mt-1 text-ink-2">
                  {windows?.length
                    ? windows.map((w) => `${weekdays[w.weekday]} ${w.start_time.slice(0, 5)}–${w.end_time.slice(0, 5)}`).join(" · ")
                    : "Aucune plage"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-muted">Cours</dt>
                <dd className="mt-1 text-ink-2 tnum">
                  {courseCounts.forming ?? 0} en formation · {courseCounts.confirmed ?? 0} validé(s) · {courseCounts.completed ?? 0} terminé(s) · {courseCounts.cancelled ?? 0} annulé(s)
                </dd>
              </div>
            </dl>
          </Panel>
        </div>

        <div className="lg:col-span-5">
          <div className="grid gap-6 lg:sticky lg:top-24">
            <Panel title="Décision" id="decision">
              <ul className="mb-5 grid gap-2 text-sm">
                <li className={validCert ? "text-success" : "text-danger"}>
                  {validCert ? "✓ Certification vérifiée et valable" : "✗ Aucune certification vérifiée et valable"}
                </li>
                <li className={t.experience_years !== null && t.experience.trim().length >= 80 ? "text-success" : "text-danger"}>
                  {t.experience_years !== null && t.experience.trim().length >= 80 ? "✓ Expérience renseignée" : "✗ Expérience incomplète"}
                </li>
                {missingList.length ? (
                  <li className="text-ink-2">
                    Fiche incomplète : {missingList.map((k) => missingLabel[k] ?? k).join(", ")}.
                  </li>
                ) : (
                  <li className="text-success">✓ Fiche complète</li>
                )}
              </ul>

              {canPublish || t.status === "suspended" ? (
                <form action={decideTeacher} className="grid gap-3">
                  <input type="hidden" name="teacher" value={id} />
                  <input type="hidden" name="decision" value={t.status === "suspended" ? "reinstate" : "approve"} />
                  <TextArea id="note-approve" name="note" rows={2} maxLength={600} label="Message au professeur" hint="facultatif" />
                  <Button type="submit" disabled={!validCert}>
                    {t.status === "suspended" ? "Rétablir et republier la fiche" : "Publier la fiche"}
                  </Button>
                  {!validCert ? <p className="text-sm text-muted">Vérifiez d&apos;abord une certification valable dans la liste des pièces.</p> : null}
                </form>
              ) : null}

              {t.status !== "suspended" && t.status !== "approved" ? (
                <form action={decideTeacher} className="mt-6 grid gap-3 border-t border-line pt-5">
                  <input type="hidden" name="teacher" value={id} />
                  <input type="hidden" name="decision" value="changes" />
                  <TextArea id="note-changes" name="note" rows={3} maxLength={600} required label="Demander des compléments" placeholder="Ex. : la copie est illisible, merci de la déposer à nouveau en PDF." />
                  <Button type="submit" variant="secondary">Envoyer la demande</Button>
                </form>
              ) : null}

              {t.status !== "suspended" ? (
                <form action={decideTeacher} className="mt-6 grid gap-3 border-t border-line pt-5">
                  <input type="hidden" name="teacher" value={id} />
                  <input type="hidden" name="decision" value="suspend" />
                  <TextArea id="note-suspend" name="note" rows={2} maxLength={600} required label="Suspendre" placeholder="Motif communiqué au professeur" />
                  <label className="flex items-start gap-2 text-sm text-ink-2">
                    <input type="checkbox" name="confirm" required className="mt-0.5 size-4 accent-[var(--color-danger)]" />
                    Je confirme : la fiche est retirée et ses groupes en formation sont annulés (crédits réservés libérés).
                  </label>
                  <Button type="submit" variant="danger">Suspendre</Button>
                </form>
              ) : null}
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
