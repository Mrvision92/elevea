"use client";

import { useActionState } from "react";
import { addDocument, saveProfile, uploadPortrait, type ProfState } from "@/app/(site)/prof/actions";
import { Button } from "@/components/ui/Button";
import { Field, Label, Select, TextArea } from "@/components/ui/Field";
import { ActionMessage } from "./forms";

const fileClass =
  "block w-full rounded-[var(--radius-field)] border border-dashed border-line-strong bg-white p-3 text-sm text-ink-2 file:mr-4 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white";

type Option = { id: string; label: string };
export type SubjectGroup = { label: string; options: Option[] };

export type ProfileValues = {
  display_name: string;
  headline: string;
  bio: string;
  approach: string;
  city: string;
  region_id: string;
  experience_years: string;
  experience: string;
  certification_title: string;
  certification_issuer: string;
  certification_year: string;
  subject_ids: string[];
  level_ids: string[];
};

export function ProfileForm({
  initial,
  subjectGroups,
  levelGroups,
  regions,
  certEditable,
  maxYear,
}: {
  initial: ProfileValues;
  subjectGroups: SubjectGroup[];
  levelGroups: SubjectGroup[];
  regions: Option[];
  certEditable: boolean;
  maxYear: number;
}) {
  const [state, action, pending] = useActionState<ProfState, FormData>(saveProfile, undefined);
  const sv = state?.values;
  const v = (k: keyof Omit<ProfileValues, "subject_ids" | "level_ids">) => sv?.[k] ?? initial[k];
  const subjects = sv ? (sv.subject_ids ?? "").split(",").filter(Boolean) : initial.subject_ids;
  const levels = sv ? (sv.level_ids ?? "").split(",").filter(Boolean) : initial.level_ids;
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action} className="grid gap-10" noValidate>
      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold text-ink">Présentation</legend>
        <Field id="display_name" name="display_name" required maxLength={60} label="Nom affiché" hint="prénom et initiale" defaultValue={v("display_name")} error={fe.display_name} />
        <Field id="headline" name="headline" required maxLength={140} label="Accroche" hint="10 à 140 caractères" placeholder="Ex. : Mathématiques en secondaire, spécialiste des débuts d'algèbre" defaultValue={v("headline")} error={fe.headline} />
        <TextArea id="bio" name="bio" required maxLength={900} rows={5} label="Présentation" hint="80 caractères minimum" defaultValue={v("bio")} error={fe.bio} />
        <TextArea id="approach" name="approach" maxLength={900} rows={4} label="Votre méthode en groupe de 4" hint="facultatif" defaultValue={v("approach")} error={fe.approach} />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold text-ink">Matières</legend>
        {subjectGroups.map((g) => (
          <div key={g.label}>
            <p className="text-sm font-semibold text-muted">{g.label}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {g.options.map((o) => (
                <label key={o.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-ink ring-1 ring-line-strong has-[:checked]:bg-ink has-[:checked]:text-white has-[:checked]:ring-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand">
                  <input type="checkbox" name="subject_ids" value={o.id} defaultChecked={subjects.includes(o.id)} className="sr-only" />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold text-ink">Années scolaires</legend>
        {levelGroups.map((g) => (
          <div key={g.label}>
            <p className="text-sm font-semibold text-muted">{g.label}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {g.options.map((o) => (
                <label key={o.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-ink ring-1 ring-line-strong has-[:checked]:bg-ink has-[:checked]:text-white has-[:checked]:ring-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand">
                  <input type="checkbox" name="level_ids" value={o.id} defaultChecked={levels.includes(o.id)} className="sr-only" />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1 text-lg font-semibold text-ink">Localisation</legend>
        <Select id="region_id" name="region_id" label="Région" defaultValue={v("region_id")}>
          <option value="">Choisir…</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </Select>
        <Field id="city" name="city" maxLength={60} label="Ville" hint="facultatif" defaultValue={v("city")} error={fe.city} />
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold text-ink">Expérience</legend>
        <Field id="experience_years" name="experience_years" type="number" inputMode="numeric" min={0} max={60} required label="Années d'enseignement" className="max-w-[12rem]" defaultValue={v("experience_years")} error={fe.experience_years} />
        <TextArea id="experience" name="experience" required maxLength={1500} rows={5} label="Votre expérience" hint="80 caractères minimum" defaultValue={v("experience")} error={fe.experience} />
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold text-ink">Certification</legend>
        {certEditable ? (
          <>
            <Field id="certification_title" name="certification_title" required maxLength={160} label="Intitulé" defaultValue={v("certification_title")} error={fe.certification_title} />
            <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
              <Field id="certification_issuer" name="certification_issuer" maxLength={160} label="Établissement ou organisme" defaultValue={v("certification_issuer")} error={fe.certification_issuer} />
              <Field id="certification_year" name="certification_year" type="number" inputMode="numeric" min={1960} max={maxYear} label="Année" defaultValue={v("certification_year")} error={fe.certification_year} />
            </div>
          </>
        ) : (
          <div className="rounded-2xl bg-surface p-4 text-sm text-ink-2">
            <p className="font-semibold text-ink">
              {initial.certification_title || "—"}
              {initial.certification_issuer ? `, ${initial.certification_issuer}` : ""}
              {initial.certification_year ? ` (${initial.certification_year})` : ""}
            </p>
            <p className="mt-1">Ces informations ont été vérifiées avec votre pièce. Pour les modifier, ajoutez une nouvelle pièce ci-dessous et écrivez à l&apos;équipe.</p>
          </div>
        )}
      </fieldset>

      <div className="grid gap-3 border-t border-line pt-6">
        <ActionMessage state={state} />
        <div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Enregistrement…" : "Enregistrer la fiche"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function PortraitForm({ hasPortrait, alt }: { hasPortrait: boolean; alt: string }) {
  const [state, action, pending] = useActionState<ProfState, FormData>(uploadPortrait, undefined);
  return (
    <div className="grid gap-3">
      <form action={action} className="grid gap-3">
        <div>
          <Label htmlFor="portrait">Photo</Label>
          <input id="portrait" name="portrait" type="file" accept="image/jpeg,image/png,image/webp" className={fileClass} aria-describedby="portrait-desc" />
          <p id="portrait-desc" className="mt-1.5 text-sm text-muted">
            Facultatif. Votre propre photo uniquement, JPG, PNG ou WebP, 5 Mo maximum. Sans photo, un monogramme s&apos;affiche.
          </p>
        </div>
        <Field id="portrait_alt" name="portrait_alt" maxLength={160} label="Description de la photo" hint="pour les lecteurs d'écran" placeholder="Ex. : Claire sourit devant un tableau blanc" defaultValue={state?.values?.portrait_alt ?? alt} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="secondary" disabled={pending}>
            Enregistrer la photo
          </Button>
          {hasPortrait ? (
            <Button type="submit" name="remove" value="1" size="sm" variant="ghost" disabled={pending}>
              Retirer la photo
            </Button>
          ) : null}
        </div>
      </form>
      <ActionMessage state={state} />
    </div>
  );
}

const kinds = [
  { value: "certification", label: "Certification pédagogique" },
  { value: "diplome", label: "Diplôme" },
  { value: "experience", label: "Attestation d'expérience" },
  { value: "identite", label: "Pièce d'identité" },
  { value: "autre", label: "Autre" },
];

export function DocumentForm() {
  const [state, action, pending] = useActionState<ProfState, FormData>(addDocument, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="doc-kind" name="kind" label="Type de pièce" defaultValue={v.kind ?? "certification"}>
          {kinds.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </Select>
        <Field id="doc-valid" name="valid_until" type="date" label="Valable jusqu'au" hint="si applicable" defaultValue={v.valid_until} error={state?.fieldErrors?.valid_until} />
      </div>
      <Field id="doc-label" name="label" required maxLength={160} label="Intitulé" placeholder="Ex. : AESI mathématiques — Haute École de Namur" defaultValue={v.label} error={state?.fieldErrors?.label} />
      <div>
        <Label htmlFor="doc-file">Fichier</Label>
        <input id="doc-file" name="file" type="file" required accept="application/pdf,image/jpeg,image/png" className={fileClass} aria-describedby="doc-file-desc" />
        <p id="doc-file-desc" className="mt-1.5 text-sm text-muted">
          PDF, JPG ou PNG, 8 Mo maximum. Visible uniquement par l&apos;équipe de vérification.
        </p>
      </div>
      <div>
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {pending ? "Envoi…" : "Ajouter la pièce"}
        </Button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}
