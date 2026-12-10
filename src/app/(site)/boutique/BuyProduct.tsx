"use client";
import { useActionState } from "react";
import { buyProduct, type BuyState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function BuyProduct({ productId, label }: { productId: string; label: string }) {
  const [state, action, pending] = useActionState<BuyState, FormData>(buyProduct, undefined);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="product" value={productId} />
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Redirection…" : label}
      </Button>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
    </form>
  );
}
