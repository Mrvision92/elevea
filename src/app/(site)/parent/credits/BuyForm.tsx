"use client";
import { useActionState, useState } from "react";
import { buyCredits, type BuyState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PackFace } from "@/components/pricing/PackFace";
import { packTotalCents, type CreditPack } from "@/lib/pricing";

const euro = (cents: number) =>
  new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

export function BuyForm({
  packs,
  basePriceCents,
  perCourse,
  initialCredits,
  next,
  provider,
}: {
  packs: CreditPack[];
  basePriceCents: number;
  perCourse: number;
  initialCredits?: number;
  next?: string;
  provider: "stripe" | "demo" | null;
}) {
  const [state, action, pending] = useActionState<BuyState, FormData>(buyCredits, undefined);
  const fallback = packs[Math.min(1, packs.length - 1)]!.credits;
  const [credits, setCredits] = useState(packs.some((p) => p.credits === initialCredits) ? initialCredits! : fallback);
  const chosen = packs.find((p) => p.credits === credits) ?? packs[0]!;
  const best = packs.reduce((a, b) => (b.unitPriceCents < a.unitPriceCents ? b : a), packs[0]!);

  return (
    <form action={action} className="grid gap-6">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <fieldset>
        <legend className="sr-only">Choisir un pack</legend>
        <div className="grid gap-3 lg:grid-cols-3">
          {packs.map((p) => (
            <label key={p.credits} className="group cursor-pointer">
              <input
                type="radio"
                name="credits"
                value={p.credits}
                checked={credits === p.credits}
                onChange={() => setCredits(p.credits)}
                className="peer sr-only"
              />
              <span className="press relative flex h-full rounded-[22px] bg-white p-5 text-ink ring-1 ring-black/[0.08] transition-[box-shadow,background-color] duration-200 group-hover:ring-brand/40 peer-checked:bg-brand-soft/50 peer-checked:ring-2 peer-checked:ring-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand md:p-6">
                <PackFace pack={p} basePriceCents={basePriceCents} perCourse={perCourse} best={p.credits === best.credits && packs.length > 1} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      {provider === null ? (
        <Notice tone="warning">Le paiement n&apos;est pas encore configuré sur ce site.</Notice>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Redirection…" : `Payer ${euro(packTotalCents(chosen))} · ${chosen.credits} crédits`}
          </Button>
          <p className="text-sm text-muted">
            {provider === "stripe" ? "Paiement sécurisé par Stripe : Visa, Mastercard, Bancontact ou PayPal." : "Mode démo : paiement simulé, aucun débit réel."}
          </p>
        </div>
      )}
    </form>
  );
}
