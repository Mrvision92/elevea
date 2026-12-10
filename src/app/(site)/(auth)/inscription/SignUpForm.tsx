"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signUp, type AuthState } from "../actions";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { m } from "@/i18n";

export function SignUpForm({ next, referral }: { next: string; referral?: { code: string; name: string } }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, undefined);
  const fe = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  return (
    <form action={action} className="grid gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="role" value="parent" />
      {referral ? (
        <>
          <input type="hidden" name="referral_code" value={referral.code} />
          <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm text-ink">
            <strong>{referral.name}</strong> vous recommande Elevea. Votre inscription passe par son lien de parrainage.
          </p>
        </>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="first_name" name="first_name" defaultValue={v.first_name} autoComplete="given-name" required label={m.auth.firstName} error={fe.first_name} />
        <Field id="last_name" name="last_name" defaultValue={v.last_name} autoComplete="family-name" required label={m.auth.lastName} error={fe.last_name} />
      </div>
      <Field id="email" name="email" defaultValue={v.email} type="email" autoComplete="email" required label={m.auth.email} error={fe.email} />
      <Field id="password" name="password" type="password" autoComplete="new-password" required minLength={8} label={m.auth.password} hint={m.auth.passwordHint} error={fe.password} />
      {referral ? null : (
        <details className="group text-sm">
          <summary className="hit inline-flex min-h-11 cursor-pointer items-center font-semibold text-brand">Vous avez un code de parrainage ?</summary>
          <Field
            id="referral_code"
            name="referral_code"
            defaultValue={v.referral_code}
            maxLength={6}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            label="Code de parrainage"
            hint="6 caractères, facultatif"
            className="mt-2 [&_input]:font-mono [&_input]:tracking-[0.12em] [&_input]:uppercase"
          />
        </details>
      )}
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      <p className="text-sm text-muted">
        En créant un compte, vous acceptez les <Link href="/conditions" className="underline">conditions d&apos;utilisation</Link> et la <Link href="/confidentialite" className="underline">politique de confidentialité</Link>.
      </p>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Création…" : m.auth.submitSignUp}</Button>
    </form>
  );
}
