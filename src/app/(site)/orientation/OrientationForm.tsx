"use client";
import { useActionState } from "react";
import { sendOrientation, type OrientationState } from "./actions";
import { Field, Select, TextArea } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function OrientationForm({ levels, defaults }: { levels: { id: string; label: string; stage: string }[]; defaults: { name: string; email: string } }) {
  const [state, action, pending] = useActionState<OrientationState, FormData>(sendOrientation, undefined);
  const fe = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  if (state?.ok) {
    return (
      <Notice tone="success" role="status" title="Demande envoyée">
        Merci. L&apos;équipe vous répond par e-mail sous 48 heures ouvrables.
      </Notice>
    );
  }
  return (
    <form action={action} className="grid gap-5" noValidate>
      <div className="hidden" aria-hidden>
        <label>Site web <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" name="name" required label="Votre nom" autoComplete="name" defaultValue={v.name ?? defaults.name} error={fe.name} />
        <Field id="email" name="email" type="email" required label="Adresse e-mail" autoComplete="email" defaultValue={v.email ?? defaults.email} error={fe.email} />
        <Select id="level_id" name="level_id" label="Année de l'élève" defaultValue={v.level_id ?? ""}>
          <option value="">Je ne sais pas / plusieurs</option>
          {(["primaire", "secondaire"] as const).map((st) => (
            <optgroup key={st} label={st === "primaire" ? "Primaire" : "Secondaire"}>
              {levels.filter((l) => l.stage === st).map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </optgroup>
          ))}
        </Select>
        <Select id="community" name="community" label="Enseignement" defaultValue={v.community ?? "fr"}>
          <option value="fr">Francophone</option>
          <option value="nl">Néerlandophone</option>
        </Select>
      </div>
      <TextArea id="message" name="message" required rows={6} maxLength={1500} label="La difficulté, en quelques phrases" placeholder="Matière, ce qui bloque, les prochaines échéances (interro, CEB, CE1D, examens)…" defaultValue={v.message} error={fe.message} />
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      <p className="text-sm text-muted">Ces informations servent uniquement à vous répondre.</p>
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">Envoyer</Button>
    </form>
  );
}
