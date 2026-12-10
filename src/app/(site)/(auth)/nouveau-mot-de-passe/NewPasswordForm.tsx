"use client";
import { useActionState } from "react";
import { updatePassword, type AuthState } from "../actions";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { m } from "@/i18n";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(updatePassword, undefined);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <Field id="password" name="password" type="password" autoComplete="new-password" required minLength={8} label={m.auth.password} hint={m.auth.passwordHint} error={state?.fieldErrors?.password} />
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      <Button type="submit" size="lg" disabled={pending}>Enregistrer</Button>
    </form>
  );
}
