"use client";
import { useActionState, useState } from "react";
import { applyReferral, buyGiftCard, redeemGiftCard, type GiftState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Field, TextArea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { PackFace } from "@/components/pricing/PackFace";
import { coursesFor, packTotalCents, type CreditPack } from "@/lib/pricing";

const euro = (cents: number) =>
  new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

/** Copie dans le presse-papiers, avec repli sur la sélection manuelle. */
export function CopyButton({ text, label, size = "sm", variant = "secondary" }: { text: string; label: string; size?: "sm" | "md"; variant?: "primary" | "secondary" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* sélection manuelle possible dans le champ */
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copié" : label}</span>
    </Button>
  );
}

export function BuyGiftForm({
  packs,
  basePriceCents,
  perCourse,
  initialCredits,
  provider,
}: {
  packs: CreditPack[];
  basePriceCents: number;
  perCourse: number;
  initialCredits?: number;
  provider: "stripe" | "demo" | null;
}) {
  const [state, action, pending] = useActionState<GiftState, FormData>(buyGiftCard, undefined);
  const fallback = packs[Math.min(1, packs.length - 1)]!.credits;
  const [credits, setCredits] = useState(packs.some((p) => p.credits === initialCredits) ? initialCredits! : fallback);
  const chosen = packs.find((p) => p.credits === credits) ?? packs[0]!;
  const v = state?.values ?? {};
  return (
    <form action={action} className="grid gap-6">
      <fieldset>
        <legend className="sr-only">Choisir une carte cadeau</legend>
        <div className="grid gap-3 lg:grid-cols-3">
          {packs.map((p) => (
            <label key={p.credits} className="group cursor-pointer">
              <input type="radio" name="credits" value={p.credits} checked={credits === p.credits} onChange={() => setCredits(p.credits)} className="peer sr-only" />
              <span className="press relative flex h-full rounded-[22px] bg-white p-5 text-ink ring-1 ring-black/[0.08] transition-[box-shadow,background-color] duration-200 group-hover:ring-brand/40 peer-checked:bg-brand-soft/50 peer-checked:ring-2 peer-checked:ring-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand md:p-6">
                <PackFace
                  pack={p}
                  basePriceCents={basePriceCents}
                  perCourse={perCourse}
                  rhythm={`${coursesFor(p.credits, perCourse)} cours de ${perCourse} h à offrir`}
                />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <Field id="recipient" name="recipient" maxLength={60} defaultValue={v.recipient} autoComplete="off" label="Pour qui ?" hint="facultatif" placeholder="Ex. : Lucas" />
        <TextArea id="message" name="message" maxLength={300} rows={2} defaultValue={v.message} label="Votre message" hint="facultatif, montré avec la carte" placeholder="Joyeux anniversaire ! Bon courage pour les examens." />
      </div>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      {provider === null ? (
        <Notice tone="warning">Le paiement n&apos;est pas encore configuré sur ce site.</Notice>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Redirection…" : `Payer ${euro(packTotalCents(chosen))} · carte de ${chosen.credits} crédits`}
          </Button>
          <p className="text-sm text-muted">
            {provider === "stripe" ? "Visa, Mastercard, Bancontact ou PayPal. Le code s'affiche ici après le paiement." : "Mode démo : paiement simulé, aucun débit réel."}
          </p>
        </div>
      )}
    </form>
  );
}

export function RedeemForm({ initialCode }: { initialCode?: string }) {
  const [state, action, pending] = useActionState<GiftState, FormData>(redeemGiftCard, undefined);
  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field
            id="gift-code"
            name="code"
            required
            maxLength={20}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            defaultValue={state?.values?.code ?? initialCode}
            label="Code de la carte"
            placeholder="XXXX-XXXX-XXXX"
            className="[&_input]:font-mono [&_input]:tracking-[0.12em] [&_input]:uppercase"
          />
        </div>
        <Button type="submit" disabled={pending}>{pending ? "Vérification…" : "Ajouter à mon solde"}</Button>
      </div>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success" role="status" title="Carte cadeau utilisée">{state.message}</Notice> : null}
    </form>
  );
}

export function ReferralCodeForm() {
  const [state, action, pending] = useActionState<GiftState, FormData>(applyReferral, undefined);
  if (state?.ok) return <Notice tone="success" role="status">{state.message}</Notice>;
  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field id="referral-code" name="code" required maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} defaultValue={state?.values?.code} label="Code de parrainage" placeholder="6 caractères" className="[&_input]:font-mono [&_input]:tracking-[0.12em] [&_input]:uppercase" />
        </div>
        <Button type="submit" variant="secondary" disabled={pending}>Enregistrer</Button>
      </div>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
    </form>
  );
}
