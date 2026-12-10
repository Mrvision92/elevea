"use client";
import { useActionState } from "react";
import { acceptInvitation, type InviteState } from "./actions";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function InvitationSignUp({ token }: { token: string }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(acceptInvitation, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-5" noValidate>
      <input type="hidden" name="token" value={token} />
      <Field id="email" name="email" type="email" autoComplete="email" required label="Ton adresse e-mail" defaultValue={state?.email} error={fe.email} description="Tu y recevras la validation de tes cours." />
      <Field id="password" name="password" type="password" autoComplete="new-password" required minLength={8} label="Choisis un mot de passe" hint="8 caractères minimum" error={fe.password} />
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      <Button type="submit" size="lg" disabled={pending}>Créer mon accès</Button>
    </form>
  );
}
