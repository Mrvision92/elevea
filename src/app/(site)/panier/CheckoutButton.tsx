"use client";
import { useActionState } from "react";
import { checkoutCart, type CartState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function CheckoutButton({ label }: { label: string }) {
  const [state, action, pending] = useActionState<CartState>(checkoutCart, undefined);
  return (
    <form action={action} className="grid gap-3">
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Redirection vers le paiement…" : label}
      </Button>
      {state?.error ? <Notice tone="warning" role="alert">{state.error}</Notice> : null}
    </form>
  );
}
