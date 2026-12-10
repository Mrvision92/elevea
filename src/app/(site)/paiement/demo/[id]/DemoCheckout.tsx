"use client";
import { useActionState, useState } from "react";
import { completeDemoPayment, type DemoState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

const methods = [
  { value: "demo_visa", label: "Visa / Mastercard", hint: "Carte de test, aucun numéro à saisir" },
  { value: "demo_bancontact", label: "Bancontact", hint: "Simulation de l'application bancaire" },
  { value: "demo_paypal", label: "PayPal", hint: "Simulation de la connexion PayPal" },
];

export function DemoCheckout({ paymentId, amountLabel, next }: { paymentId: string; amountLabel: string; next: string }) {
  const [state, action, pending] = useActionState<DemoState, FormData>(completeDemoPayment, undefined);
  const [method, setMethod] = useState(methods[0]!.value);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="payment" value={paymentId} />
      <input type="hidden" name="next" value={next} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold text-ink">Moyen de paiement</legend>
        {methods.map((m) => (
          <label key={m.value} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-line-strong has-[:checked]:ring-2 has-[:checked]:ring-brand">
            <input type="radio" name="method" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} className="size-4 accent-[var(--color-brand)]" />
            <span>
              <span className="block font-semibold text-ink">{m.label}</span>
              <span className="text-sm text-muted">{m.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      <Button type="submit" name="outcome" value="pay" size="lg" disabled={pending}>Payer {amountLabel}</Button>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="outcome" value="fail" variant="secondary" size="sm" disabled={pending}>Simuler un refus</Button>
        <Button type="submit" name="outcome" value="cancel" variant="ghost" size="sm" disabled={pending}>Annuler</Button>
      </div>
    </form>
  );
}
