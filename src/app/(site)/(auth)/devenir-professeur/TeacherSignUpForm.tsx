"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signUpTeacher, type AuthState } from "../actions";
import { Field, TextArea } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { m } from "@/i18n";

export function TeacherSignUpForm({ maxYear }: { maxYear: number }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUpTeacher, undefined);
  const fe = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  const errorCount = Object.keys(fe).length;
  return (
    <form action={action} className="grid gap-10" noValidate>
      {errorCount ? (
        <Notice tone="danger" role="alert">
          {errorCount === 1 ? "Un champ est à corriger." : `${errorCount} champs sont à corriger.`} Le fichier doit être sélectionné à nouveau.
        </Notice>
      ) : null}

      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold text-ink">1. Votre compte</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="first_name" name="first_name" defaultValue={v.first_name} autoComplete="given-name" required label={m.auth.firstName} error={fe.first_name} />
          <Field id="last_name" name="last_name" defaultValue={v.last_name} autoComplete="family-name" required label={m.auth.lastName} error={fe.last_name} description="Seule l'initiale apparaît sur votre fiche." />
        </div>
        <Field id="email" name="email" defaultValue={v.email} type="email" autoComplete="email" required label={m.auth.email} error={fe.email} />
        <Field id="password" name="password" type="password" autoComplete="new-password" required minLength={8} label={m.auth.password} hint={m.auth.passwordHint} error={fe.password} />
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold text-ink">2. Certification</legend>
        <Field id="certification_title" name="certification_title" defaultValue={v.certification_title} required label="Intitulé" placeholder="Ex. : AESI en mathématiques" error={fe.certification_title} />
        <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
          <Field id="certification_issuer" name="certification_issuer" defaultValue={v.certification_issuer} required label="Établissement ou organisme" placeholder="Ex. : Haute École de Namur" error={fe.certification_issuer} />
          <Field id="certification_year" name="certification_year" defaultValue={v.certification_year} type="number" inputMode="numeric" min={1960} max={maxYear} required label="Année" error={fe.certification_year} />
        </div>
        <Field id="valid_until" name="valid_until" defaultValue={v.valid_until} type="date" label="Valable jusqu'au" hint="si la pièce a une date de fin" error={fe.valid_until} />
        <div>
          <label htmlFor="certification_file" className="mb-1.5 block text-sm font-semibold text-ink">
            Copie de la certification
          </label>
          <input
            id="certification_file"
            name="certification_file"
            type="file"
            required
            accept="application/pdf,image/jpeg,image/png"
            aria-invalid={fe.certification_file ? true : undefined}
            aria-describedby="certification_file-desc"
            className="block w-full rounded-[var(--radius-field)] border border-dashed border-line-strong bg-white p-3 text-sm text-ink-2 file:mr-4 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white aria-[invalid=true]:border-danger"
          />
          <p id="certification_file-desc" className="mt-1.5 text-sm text-muted">PDF, JPG ou PNG, 8 Mo maximum. Visible uniquement par l&apos;équipe de vérification.</p>
          {fe.certification_file ? <p className="mt-1.5 text-sm font-medium text-danger">{fe.certification_file}</p> : null}
        </div>
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-1 text-lg font-semibold text-ink">3. Expérience</legend>
        <Field id="experience_years" name="experience_years" defaultValue={v.experience_years} type="number" inputMode="numeric" min={0} max={60} required label="Années d'enseignement" className="max-w-[12rem]" error={fe.experience_years} />
        <TextArea
          id="experience"
          name="experience"
          defaultValue={v.experience}
          required
          rows={5}
          maxLength={1500}
          label="Votre expérience"
          hint="80 caractères minimum"
          placeholder="Établissements, années et matières enseignées, remédiation, préparation au CEB / CE1D / CESS…"
          error={fe.experience}
        />
      </fieldset>

      <div className="grid gap-5">
        <label className="flex items-start gap-3 text-[0.9375rem] text-ink-2">
          <input type="checkbox" name="honest" className="mt-1 size-4 accent-[var(--color-brand)]" aria-invalid={fe.honest ? true : undefined} />
          <span>
            Je certifie que la pièce déposée est authentique et à mon nom. J&apos;accepte les <Link href="/conditions" className="underline">conditions</Link> et la <Link href="/confidentialite" className="underline">politique de confidentialité</Link>.
            {fe.honest ? <span className="mt-1 block text-sm font-medium text-danger">{fe.honest}</span> : null}
          </span>
        </label>
        {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
        <Button type="submit" size="lg" disabled={pending} className="sm:justify-self-start">
          {pending ? "Envoi…" : "Créer mon compte professeur"}
        </Button>
      </div>
    </form>
  );
}
