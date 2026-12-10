"use client";
import { useActionState } from "react";
import { requestPasswordReset, type AuthState } from "../actions";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { m } from "@/i18n";

export function ResetForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, undefined);
  if (state?.ok) return <Notice tone="success" role="status">{m.auth.resetSent}</Notice>;
  return (
    <form action={action} className="grid gap-5" noValidate>
      <Field id="email" name="email" type="email" autoComplete="email" required label={m.auth.email} error={state?.fieldErrors?.email} />
      <Button type="submit" size="lg" disabled={pending}>Envoyer le lien</Button>
    </form>
  );
}
