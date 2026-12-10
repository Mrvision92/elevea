"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signIn, resendConfirmation, type AuthState } from "../actions";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { m } from "@/i18n";
import { Email } from "@/components/ui/Email";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);
  const [resent, resend, resending] = useActionState<AuthState, FormData>(resendConfirmation, undefined);
  return (
    <div className="grid gap-5">
      <form action={action} className="grid gap-5" noValidate>
        <input type="hidden" name="next" value={next} />
        <Field id="email" name="email" type="email" autoComplete="email" required label={m.auth.email} error={state?.fieldErrors?.email} defaultValue={state?.email} />
        <Field
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          label={m.auth.password}
          error={state?.fieldErrors?.password}
          hint={<Link href="/mot-de-passe-oublie" className="hit font-medium text-brand hover:underline">{m.auth.forgot}</Link>}
        />
        {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Connexion…" : m.auth.submitSignIn}</Button>
      </form>
      {state?.email && state.error === m.auth.emailNotConfirmed ? (
        <form action={resend}>
          <input type="hidden" name="email" value={state.email} />
          <input type="hidden" name="next" value={next} />
          {resent?.ok ? (
            <Notice tone="success">Nouveau lien envoyé à <Email value={state.email} />.</Notice>
          ) : (
            <Button type="submit" variant="secondary" disabled={resending}>Renvoyer le lien de confirmation</Button>
          )}
        </form>
      ) : null}
    </div>
  );
}
