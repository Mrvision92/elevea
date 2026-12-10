"use client";
import { useActionState, useState } from "react";
import { addChild, archiveChild, createInvitation, updateChild, type ChildState } from "./actions";
import { Field, Select } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

type Opt = { id: string; label: string; stage: string };
type Reg = { id: string; name: string };

/** Options d'année (appel de fonction : <Select> lit directement ses <option>). */
function levelOptions(levels: Opt[]) {
  return (
    <>
      <option value="">Choisir…</option>
      {(["primaire", "secondaire"] as const).map((st) => (
        <optgroup key={st} label={st === "primaire" ? "Primaire" : "Secondaire"}>
          {levels.filter((l) => l.stage === st).map((l) => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Jour et mois seulement : il n'en faut pas plus pour fêter l'anniversaire. */
function BirthdayFields({ prefix, day, month, error }: { prefix: string; day?: number | null; month?: number | null; error?: string }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-sm font-semibold text-ink">
        <span>Anniversaire</span>
        <span className="text-xs font-normal text-muted">facultatif · 1 crédit offert ce jour-là</span>
      </legend>
      <div className="grid grid-cols-[5.5rem_1fr] gap-2">
        <Select id={`${prefix}-bday`} name="birth_day" label="Jour" hideLabel defaultValue={day ? String(day) : ""}>
          <option value="">Jour</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i + 1} value={i + 1}>{i + 1}</option>
          ))}
        </Select>
        <Select id={`${prefix}-bmonth`} name="birth_month" label="Mois" hideLabel defaultValue={month ? String(month) : ""}>
          <option value="">Mois</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </Select>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </fieldset>
  );
}

export function AddChildForm({ levels, regions, next }: { levels: Opt[]; regions: Reg[]; next?: string }) {
  const [state, action, pending] = useActionState<ChildState, FormData>(addChild, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="first_name" name="first_name" required maxLength={40} autoComplete="off" label="Prénom" error={fe.first_name} />
        <Select id="level_id" name="level_id" required label="Année scolaire" defaultValue="" aria-invalid={fe.level_id ? true : undefined}>
          {levelOptions(levels)}
        </Select>
        <Select id="community" name="community" label="Enseignement" defaultValue="fr">
          <option value="fr">Francophone</option>
          <option value="nl">Néerlandophone</option>
        </Select>
        <Select id="region_id" name="region_id" label="Région" hint="pour proposer des profs proches" defaultValue="">
          <option value="">Non précisée</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </Select>
        <BirthdayFields prefix="new" error={fe.birthday} />
      </div>
      {fe.level_id ? <p className="text-sm text-danger">{fe.level_id}</p> : null}
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success" role="status">Enfant ajouté.</Notice> : null}
      <Button type="submit" disabled={pending} className="justify-self-start">Ajouter</Button>
    </form>
  );
}

export function EditChildForm({
  child,
  levels,
  regions,
}: {
  child: { id: string; levelId: string; community: string; regionId: string | null; birthDay: number | null; birthMonth: number | null };
  levels: Opt[];
  regions: Reg[];
}) {
  const [state, action, pending] = useActionState<ChildState, FormData>(updateChild, undefined);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="child" value={child.id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select id={`lvl-${child.id}`} name="level_id" label="Année" defaultValue={child.levelId}>
          {levelOptions(levels)}
        </Select>
        <Select id={`com-${child.id}`} name="community" label="Enseignement" defaultValue={child.community}>
          <option value="fr">Francophone</option>
          <option value="nl">Néerlandophone</option>
        </Select>
        <Select id={`reg-${child.id}`} name="region_id" label="Région" defaultValue={child.regionId ?? ""}>
          <option value="">Non précisée</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </Select>
        <BirthdayFields prefix={child.id} day={child.birthDay} month={child.birthMonth} />
      </div>
      {state?.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      {state?.ok ? <p role="status" className="text-sm text-success">Enregistré.</p> : null}
      <Button type="submit" size="sm" variant="secondary" disabled={pending} className="justify-self-start">Enregistrer</Button>
    </form>
  );
}

export function InvitationForm({ childId, firstName, hasPending }: { childId: string; firstName: string; hasPending: boolean }) {
  const [state, action, pending] = useActionState<ChildState, FormData>(createInvitation, undefined);
  const [copied, setCopied] = useState(false);
  if (state?.link) {
    return (
      <div className="grid gap-2 rounded-2xl bg-brand-soft p-4" role="status">
        <p className="text-sm font-semibold text-ink">Lien d&apos;accès de {firstName} (valable 7 jours, une seule utilisation)</p>
        <input readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} aria-label="Lien d'invitation" className="h-10 w-full rounded-xl border border-brand-line bg-white px-3 text-sm" />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(state.link!);
                setCopied(true);
              } catch {
                /* sélection manuelle */
              }
            }}
          >
            {copied ? "Copié" : "Copier le lien"}
          </Button>
        </div>
        <p className="text-xs text-ink-2">Envoyez-le à {firstName} : il ou elle choisira son adresse e-mail et son mot de passe. Ce lien ne sera plus affiché.</p>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="child" value={childId} />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {hasPending ? "Créer un nouveau lien d'accès" : "Créer son accès élève"}
      </Button>
      {hasPending ? <span className="text-xs text-muted">Un lien non utilisé existe ; en créer un nouveau annule l&apos;ancien.</span> : null}
      {state?.error ? <p role="alert" className="w-full text-sm text-danger">{state.error}</p> : null}
    </form>
  );
}

export function ArchiveChildButton({ childId, firstName }: { childId: string; firstName: string }) {
  const [state, action, pending] = useActionState<ChildState, FormData>(archiveChild, undefined);
  const [confirm, setConfirm] = useState(false);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="child" value={childId} />
      {confirm ? (
        <>
          <span className="text-sm text-ink-2">Retirer {firstName} du compte ?</span>
          <Button type="submit" size="sm" variant="danger" disabled={pending}>Retirer</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm(false)}>Annuler</Button>
        </>
      ) : (
        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm(true)}>Retirer du compte</Button>
      )}
      {state?.error ? <p role="alert" className="w-full text-sm text-danger">{state.error}</p> : null}
    </form>
  );
}
