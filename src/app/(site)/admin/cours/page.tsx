import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { capFirst, formatDayLong, formatTime } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { Field } from "@/components/ui/Field";
import { Flash } from "@/components/admin/Flash";
import { FilterTabs } from "@/components/admin/FilterTabs";
import { courseStatusLabel, courseStatusTone, formatStamp, personName, requestStatusLabel } from "@/components/admin/labels";
import { adminCancelCourse, adminRefundRequestCredit } from "./actions";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = { title: "Cours · Administration", robots: { index: false } };

const statuses = ["forming", "confirmed", "completed", "cancelled", "open"] as const;
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminCourses({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const statut = statuses.includes(sp.statut as (typeof statuses)[number]) ? (sp.statut as (typeof statuses)[number]) : sp.statut === "tous" ? "tous" : "actifs";
  const quand = sp.quand === "passe" ? "passe" : sp.quand === "tout" ? "tout" : "avenir";
  const nowIso = new Date().toISOString();
  const db = createAdminClient();

  let q = db
    .from("courses")
    .select("id, teacher_id, starts_at, ends_at, deadline_at, subject_id, level_id, status, capacity, teams_set_at, confirmed_at, cancelled_at, cancel_reason, teacher_profiles(display_name)")
    .limit(80);
  if (statut === "actifs") q = q.in("status", ["forming", "confirmed"]);
  else if (statut !== "tous") q = q.eq("status", statut);
  else q = q.neq("status", "open");
  if (quand === "avenir") q = q.gte("ends_at", nowIso).order("starts_at", { ascending: true });
  else if (quand === "passe") q = q.lt("ends_at", nowIso).order("starts_at", { ascending: false });
  else q = q.order("starts_at", { ascending: false });
  const [{ data: courses }, ref] = await Promise.all([q, getReference()]);
  const ids = (courses ?? []).map((c) => c.id);

  const { data: requests } = ids.length
    ? await db
        .from("course_requests")
        .select("id, course_id, status, created_at, decided_at, reason, credits, children(first_name), profiles!course_requests_guardian_id_fkey(first_name, last_name, email)")
        .in("course_id", ids)
        .order("created_at")
    : { data: [] };
  const requestIds = (requests ?? []).map((r) => r.id);
  const { data: debits } = requestIds.length
    ? await db.from("credit_ledger").select("request_id, kind").in("kind", ["debit", "refund_credit"]).in("request_id", requestIds)
    : { data: [] };
  const debited = new Set((debits ?? []).filter((d) => d.kind === "debit").map((d) => d.request_id));
  const refunded = new Set((debits ?? []).filter((d) => d.kind === "refund_credit").map((d) => d.request_id));
  const byCourse = new Map<string, NonNullable<typeof requests>>();
  for (const r of requests ?? []) byCourse.set(r.course_id, [...(byCourse.get(r.course_id) ?? []), r]);

  const here = `/admin/cours?statut=${statut}&quand=${quand}`;
  const tab = (s: string, label: string) => ({ href: `/admin/cours?statut=${s}&quand=${quand}`, label, active: statut === s });
  const when = (w: string, label: string) => ({ href: `/admin/cours?statut=${statut}&quand=${w}`, label, active: quand === w });

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <PageHeader title="Cours" lead="Groupes en formation, cours validés et historique. Annuler un cours libère les crédits réservés et rend les crédits déjà débités." />
      <Flash sp={sp} />
      <div className="grid gap-3">
        <FilterTabs
          label="Statut"
          items={[tab("actifs", "En formation et validés"), tab("forming", "En formation"), tab("confirmed", "Validés"), tab("completed", "Terminés"), tab("cancelled", "Annulés"), tab("open", "Créneaux libres"), tab("tous", "Tous")]}
        />
        <FilterTabs label="Période" items={[when("avenir", "À venir"), when("passe", "Passés"), when("tout", "Tout")]} />
      </div>

      {courses?.length ? (
        <ul className="grid gap-4">
          {courses.map((c) => {
            const reqs = byCourse.get(c.id) ?? [];
            const accepted = reqs.filter((r) => r.status === "accepted").length;
            const pending = reqs.filter((r) => r.status === "pending").length;
            const subject = c.subject_id ? ref.subjectById.get(c.subject_id) : null;
            const level = c.level_id ? ref.levelById.get(c.level_id) : null;
            const cancellable = ["open", "forming", "confirmed"].includes(c.status) && c.ends_at > nowIso;
            return (
              <li key={c.id} className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink tnum">
                        {capFirst(formatDayLong(c.starts_at))} · {formatTime(c.starts_at)}–{formatTime(c.ends_at)}
                      </span>
                      <Badge tone={courseStatusTone[c.status]}>{courseStatusLabel[c.status]}</Badge>
                    </p>
                    <p className="mt-1 text-sm text-ink-2">
                      {subject && level ? `${subject.name} · ${level.label}` : "Matière fixée à la première demande"} · {c.teacher_profiles?.display_name ?? "—"}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {c.status === "forming" ? `Échéance : ${formatStamp(c.deadline_at)}` : null}
                      {c.status === "confirmed" ? `Validé le ${formatStamp(c.confirmed_at)} · lien Teams ${c.teams_set_at ? "renseigné" : "pas encore collé"}` : null}
                      {c.status === "cancelled" ? `Annulé le ${formatStamp(c.cancelled_at)}${c.cancel_reason ? ` · ${c.cancel_reason}` : ""}` : null}
                    </p>
                  </div>
                  <GroupMeter accepted={accepted} pending={pending} capacity={c.capacity} />
                </div>

                {reqs.length ? (
                  <ul className="mt-4 divide-y divide-line border-t border-line">
                    {reqs.map((r) => {
                      const canRefund = debited.has(r.id) && !refunded.has(r.id);
                      return (
                        <li key={r.id} className="grid gap-2 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
                          <span>
                            <strong className="text-ink">{r.children?.first_name ?? "Élève"}</strong>
                            <span className="text-ink-2"> · {personName(r.profiles)} (<Email value={r.profiles?.email} />)</span>
                            <span className="block text-muted">
                              {requestStatusLabel[r.status]} · demandé le {formatStamp(r.created_at)}
                              {debited.has(r.id) ? ` · ${r.credits} crédit${r.credits > 1 ? "s" : ""} débité${r.credits > 1 ? "s" : ""}` : ""}
                              {refunded.has(r.id) ? ` · crédit${r.credits > 1 ? "s" : ""} rendu${r.credits > 1 ? "s" : ""}` : ""}
                              {r.reason ? ` · ${r.reason}` : ""}
                            </span>
                          </span>
                          {canRefund ? (
                            <details className="sm:justify-self-end">
                              <summary className="cursor-pointer py-2.5 font-semibold text-brand">{r.credits > 1 ? "Rendre les crédits" : "Rendre le crédit"}</summary>
                              <form action={adminRefundRequestCredit} className="mt-2 grid gap-2 sm:w-80">
                                <input type="hidden" name="request" value={r.id} />
                                <input type="hidden" name="return" value={here} />
                                <Field id={`reason-${r.id}`} name="reason" required minLength={5} maxLength={300} label="Motif communiqué à la famille" placeholder="Ex. : professeur absent" />
                                <Button type="submit" size="sm" variant="secondary">Rendre {r.credits} crédit{r.credits > 1 ? "s" : ""}</Button>
                              </form>
                            </details>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}

                {cancellable ? (
                  <details className="mt-4 border-t border-line pt-4">
                    <summary className="cursor-pointer py-2.5 text-sm font-semibold text-danger">{c.status === "open" ? "Retirer ce créneau libre" : "Annuler ce cours"}</summary>
                    <form action={adminCancelCourse} className="mt-3 grid gap-3 sm:max-w-lg">
                      <input type="hidden" name="course" value={c.id} />
                      <input type="hidden" name="return" value={here} />
                      {c.status !== "open" ? (
                        <Field id={`cancel-${c.id}`} name="reason" required minLength={5} maxLength={300} label="Motif envoyé aux familles et au professeur" />
                      ) : null}
                      <label className="flex items-start gap-2 text-sm text-ink-2">
                        <input type="checkbox" name="confirm" required className="mt-0.5 size-4" />
                        {c.status === "open"
                          ? "Je confirme le retrait de ce créneau."
                          : c.status === "confirmed"
                            ? "Je confirme : les 4 familles récupèrent leur crédit débité et sont prévenues."
                            : "Je confirme : les crédits réservés sont libérés et les familles prévenues."}
                      </label>
                      <Button type="submit" size="sm" variant="danger" className="justify-self-start">Confirmer</Button>
                    </form>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Aucun cours pour ces filtres" />
      )}
      {(courses?.length ?? 0) >= 80 ? <p className="text-sm text-muted">80 premiers résultats affichés : affinez les filtres.</p> : null}
    </div>
  );
}
