"use client";
import { useActionState } from "react";
import { resendConfirmation, type AuthState } from "../actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function ResendForm({ email, next }: { email: string; next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(resendConfirmation, undefined);
  if (state?.ok) return <Notice tone="success" role="status">Nouveau lien envoyé.</Notice>;
  return (
    <form action={action}>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <Button type="submit" variant="secondary" disabled={pending}>Renvoyer le lien</Button>
      {state?.error ? <p className="mt-2 text-sm text-danger">{state.error}</p> : null}
    </form>
  );
}
