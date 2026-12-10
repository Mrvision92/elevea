"use client";

import { useActionState, useId, useState } from "react";
import {
  cancelCourse,
  decideRequest,
  saveAvailability,
  saveReport,
  setTeamsUrl,
  submitApplication,
  uploadMaterial,
  type ProfState,
} from "@/app/(site)/prof/actions";
import { Button } from "@/components/ui/Button";
import { Field, Label, Select, TextArea, inputClass } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { cn } from "@/lib/cn";

export function ActionMessage({ state, className }: { state: ProfState; className?: string }) {
  return (
    <div aria-live="polite" className={className}>
      {state?.error ? (
        <Notice tone="danger" role="alert">
          {state.error}
        </Notice>
      ) : state?.message ? (
        <Notice tone="success" role="status">
          {state.message}
        </Notice>
      ) : null}
    </div>
  );
}

const fileClass =
  "block w-full rounded-[var(--radius-field)] border border-dashed border-line-strong bg-white p-3 text-sm text-ink-2 file:mr-4 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white";

// ----------------------------------------------------------------- Demandes

export type BoardRequest = { id: string; firstName: string; detail: string; note: string | null; requestedAt: string };
export type BoardGroup = {
  courseId: string;
  when: string;
  time: string;
  label: string;
  deadline: string;
  accepted: number;
  pending: number;
  capacity: number;
  requests: BoardRequest[];
};

/** Demandes en attente, à accepter une par une. Un seul message d'état pour toute la liste. */
export function RequestBoard({ groups }: { groups: BoardGroup[] }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(decideRequest, undefined);
  const [refusing, setRefusing] = useState<string | null>(null);
  return (
    <div className="grid gap-6">
      <ActionMessage state={state} className="sticky top-20 z-20 empty:hidden" />
      {groups.map((g) => {
        const last = g.capacity - g.accepted === 1;
        return (
          <section key={g.courseId} aria-labelledby={`c-${g.courseId}`} className="rounded-[var(--radius-card)] bg-white ring-1 ring-line">
            <header className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 id={`c-${g.courseId}`} className="text-lg font-semibold text-ink">
                  {g.when} · <span className="tnum">{g.time}</span>
                </h2>
                <p className="text-sm text-ink-2">{g.label}</p>
                <p className="mt-1 text-xs text-muted">Échéance pour atteindre 4 élèves : {g.deadline}</p>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <GroupMeter accepted={g.accepted} pending={g.pending} capacity={g.capacity} />
                <a href={`/prof/cours/${g.courseId}`} className="hit text-sm font-semibold text-brand underline-offset-4 hover:underline">
                  Détail du cours
                </a>
              </div>
            </header>
            {last ? (
              <p className="border-b border-line bg-brand-soft/50 px-5 py-2.5 text-sm text-ink">
                Dernière place : la prochaine acceptation <strong>valide le cours</strong>, débite 2 crédits par élève (un cours de 2 h) et prévient les 4 familles. Les autres demandes seront alors déclinées et leurs crédits rendus.
              </p>
            ) : null}
            <ul className="divide-y divide-line">
              {g.requests.map((r) => (
                <li key={r.id} className="grid gap-3 p-5 sm:grid-cols-[1fr_auto] sm:items-start">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{r.firstName}</p>
                    <p className="text-sm text-ink-2">{r.detail}</p>
                    {r.note ? <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-sm text-ink-2">« {r.note} »</p> : null}
                    <p className="mt-1 text-xs text-muted">Demande envoyée {r.requestedAt}</p>
                  </div>
                  <div className="flex flex-col gap-2 sm:items-end">
                    <form action={action}>
                      <input type="hidden" name="request" value={r.id} />
                      <input type="hidden" name="decision" value="accept" />
                      <Button type="submit" size="sm" disabled={pending} className="w-full sm:w-auto">
                        {last ? "Accepter et valider le cours" : `Accepter ${r.firstName}`}
                      </Button>
                    </form>
                    {refusing === r.id ? (
                      <form action={action} className="grid w-full gap-2 sm:w-72">
                        <input type="hidden" name="request" value={r.id} />
                        <input type="hidden" name="decision" value="decline" />
                        <label htmlFor={`reason-${r.id}`} className="text-sm font-semibold text-ink">
                          Motif <span className="font-normal text-muted">(facultatif, transmis à la famille)</span>
                        </label>
                        <input id={`reason-${r.id}`} name="reason" maxLength={300} className={inputClass} placeholder="Ex. : niveau trop éloigné du groupe" />
                        <div className="flex gap-2">
                          <Button type="submit" size="sm" variant="danger" disabled={pending}>
                            Refuser
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => setRefusing(null)}>
                            Annuler
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <Button type="button" size="sm" variant="secondary" onClick={() => setRefusing(r.id)} className="w-full sm:w-auto">
                        Refuser…
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ----------------------------------------------------------------- Cours

export function TeamsLinkForm({ courseId, current }: { courseId: string; current: string | null }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(setTeamsUrl, undefined);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="course" value={courseId} />
      <Field
        id="teams_url"
        name="teams_url"
        type="url"
        inputMode="url"
        required
        label="Lien de la réunion Teams"
        placeholder="https://teams.microsoft.com/l/meetup-join/…"
        defaultValue={state?.values?.teams_url ?? current ?? ""}
        error={state?.fieldErrors?.teams_url}
        description="Créez la réunion dans Teams puis collez son lien. Il n'est montré qu'aux 4 élèves confirmés, 15 minutes avant le début."
      />
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          {current ? "Mettre à jour le lien" : "Enregistrer le lien"}
        </Button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

export function MaterialForm({ courseId }: { courseId: string }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(uploadMaterial, undefined);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="course" value={courseId} />
      <Field id="material-title" name="title" maxLength={120} label="Titre" hint="facultatif" defaultValue={state?.values?.title} placeholder="Ex. : Fiche d'exercices — équations" />
      <div>
        <Label htmlFor="material-file">Fichier PDF</Label>
        <input id="material-file" name="file" type="file" required accept="application/pdf" className={fileClass} aria-describedby="material-file-desc" />
        <p id="material-file-desc" className="mt-1.5 text-sm text-muted">
          PDF uniquement, 8 Mo maximum. Visible par les élèves du cours dans la salle de cours.
        </p>
      </div>
      <div>
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {pending ? "Envoi…" : "Ajouter le support"}
        </Button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

export function ReportForm({
  courseId,
  childId,
  firstName,
  initial,
  published,
  canPublish,
}: {
  courseId: string;
  childId: string;
  firstName: string;
  initial: { topic: string; acquired: string; to_review: string; homework: string };
  published: boolean;
  canPublish: boolean;
}) {
  const [state, action, pending] = useActionState<ProfState, FormData>(saveReport, undefined);
  const v = state?.values ?? initial;
  const id = useId();
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="course" value={courseId} />
      <input type="hidden" name="child" value={childId} />
      <Field id={`${id}-topic`} name="topic" maxLength={200} label="Thème travaillé" defaultValue={v.topic} />
      <TextArea id={`${id}-acq`} name="acquired" maxLength={1200} rows={3} label="Ce qui est acquis" hint="requis pour publier" defaultValue={v.acquired} />
      <TextArea id={`${id}-rev`} name="to_review" maxLength={1200} rows={3} label="Ce qu'il reste à revoir" defaultValue={v.to_review} />
      <TextArea id={`${id}-hw`} name="homework" maxLength={600} rows={2} label="Travail conseillé" defaultValue={v.homework} />
      <div className="flex flex-wrap gap-2">
        {!published ? (
          <Button type="submit" name="publish" value="0" size="sm" variant="secondary" disabled={pending}>
            Enregistrer le brouillon
          </Button>
        ) : null}
        <Button type="submit" name="publish" value="1" size="sm" disabled={pending || !canPublish}>
          {published ? "Mettre à jour" : `Publier pour ${firstName}`}
        </Button>
      </div>
      {!canPublish ? <p className="text-sm text-muted">La publication s&apos;ouvre au début du cours.</p> : null}
      <ActionMessage state={state} />
    </form>
  );
}

export function CancelCourseForm({ courseId, confirmed }: { courseId: string; confirmed: boolean }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(cancelCourse, undefined);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Annuler ce cours…
      </Button>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-danger/25 bg-danger-soft p-4">
      <input type="hidden" name="course" value={courseId} />
      <p className="text-sm text-ink">
        {confirmed
          ? "Le cours est validé : les 4 familles seront prévenues et leurs crédits rendus. L'équipe est informée de l'annulation."
          : "Les demandes en cours seront annulées et les crédits réservés rendus aux familles."}
      </p>
      <TextArea id="cancel-reason" name="reason" required minLength={5} maxLength={300} rows={2} label="Motif, transmis aux familles" defaultValue={state?.values?.reason} error={state?.fieldErrors?.reason} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" variant="danger" disabled={pending}>
          Confirmer l&apos;annulation
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Garder le cours
        </Button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

// ----------------------------------------------------------------- Disponibilités

export type WindowRow = { weekday: number; start: string; end: string };
const WEEKDAYS = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const HOURS = Array.from({ length: 31 }, (_, i) => {
  const m = 7 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function AvailabilityEditor({ initial, courseMinutes }: { initial: WindowRow[]; courseMinutes: number }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(saveAvailability, undefined);
  const [rows, setRows] = useState<(WindowRow & { key: number })[]>(() => initial.map((w, i) => ({ ...w, key: i })));
  const [nextKey, setNextKey] = useState(initial.length);

  const problems = rows.map((r, i) => {
    const len = toMin(r.end) - toMin(r.start);
    if (len < courseMinutes) return `Au moins ${courseMinutes} minutes.`;
    if (rows.some((o, j) => j !== i && o.weekday === r.weekday && o.start < r.end && r.start < o.end)) return "Chevauche une autre plage du même jour.";
    return null;
  });
  const slotsPerWeek = rows.reduce((n, r, i) => n + (problems[i] ? 0 : Math.floor((toMin(r.end) - toMin(r.start)) / courseMinutes)), 0);
  const sorted = [...rows].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));

  function update(key: number, patch: Partial<WindowRow>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="windows" value={JSON.stringify(rows.map(({ weekday, start, end }) => ({ weekday, start, end })))} />
      {sorted.length ? (
        <ul className="grid gap-3">
          {sorted.map((r) => {
            const i = rows.findIndex((x) => x.key === r.key);
            const problem = problems[i];
            const count = problem ? 0 : Math.floor((toMin(r.end) - toMin(r.start)) / courseMinutes);
            return (
              <li key={r.key} className={cn("rounded-2xl bg-surface p-4 ring-1", problem ? "ring-danger/40" : "ring-transparent")}>
                <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-[1.3fr_1fr_1fr_auto] sm:items-end">
                  <legend className="sr-only">Plage {WEEKDAYS[r.weekday]} {r.start}–{r.end}</legend>
                  <Select id={`d-${r.key}`} label="Jour" value={String(r.weekday)} onChange={(e) => update(r.key, { weekday: Number(e.target.value) })} className="col-span-2 sm:col-span-1">
                    {WEEKDAYS.slice(1).map((d, k) => (
                      <option key={d} value={k + 1}>
                        {d}
                      </option>
                    ))}
                  </Select>
                  <Select id={`s-${r.key}`} label="De" value={r.start} onChange={(e) => update(r.key, { start: e.target.value })}>
                    {HOURS.slice(0, -4).map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </Select>
                  <Select id={`e-${r.key}`} label="À" value={r.end} onChange={(e) => update(r.key, { end: e.target.value })}>
                    {HOURS.slice(4).map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </Select>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="col-span-2 justify-self-start sm:col-span-1 sm:mb-1">
                    Retirer
                  </Button>
                </fieldset>
                <p className={cn("mt-2 text-sm", problem ? "font-medium text-danger" : "text-muted")}>
                  {problem ?? `${count} créneau${count > 1 ? "x" : ""} de ${courseMinutes / 60} h`}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line-strong px-5 py-6 text-center text-sm text-ink-2">Aucune plage : aucun créneau n&apos;est proposé aux familles.</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={rows.length >= 21}
          onClick={() => {
            const last = sorted[sorted.length - 1];
            setRows((rs) => [...rs, { key: nextKey, weekday: last ? Math.min(7, last.weekday + 1) : 3, start: "14:00", end: "18:00" }]);
            setNextKey((k) => k + 1);
          }}
        >
          + Ajouter une plage
        </Button>
        <p className="text-sm text-ink-2 tnum">
          {slotsPerWeek} créneau{slotsPerWeek > 1 ? "x" : ""} par semaine
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button type="submit" disabled={pending || problems.some(Boolean)}>
          {pending ? "Enregistrement…" : "Enregistrer et publier"}
        </Button>
        <p className="text-sm text-muted">Les créneaux sans demande hors de ces plages seront retirés.</p>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

// ----------------------------------------------------------------- Candidature

export function SubmitApplicationButton({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(submitApplication, undefined);
  return (
    <form action={action} className="grid gap-3">
      <div>
        <Button type="submit" disabled={pending || disabled}>
          {pending ? "Envoi…" : "Envoyer pour vérification"}
        </Button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}
