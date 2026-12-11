"use client";
import Link from "next/link";
import { useActionState } from "react";
import { addToCart, type CartState } from "@/app/(site)/panier/actions";
import { Button, buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/** Bouton « Ajouter au panier », puis lien vers le panier une fois le produit ajouté. */
export function AddToCart({ productId, inCart, cartCount }: { productId: string; inCart: boolean; cartCount: number }) {
  const [state, action, pending] = useActionState<CartState, FormData>(addToCart, undefined);
  if (inCart) {
    return (
      <div className="grid gap-3">
        <p className="flex items-center gap-2 font-semibold text-success" role="status">
          <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0">
            <path d="m5 10.5 3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Dans votre panier
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href="/panier" className={buttonClass("primary", "lg")}>
            Voir le panier · {cartCount}
          </Link>
          <Link href="/boutique" className={buttonClass("secondary", "lg")}>
            Continuer mes achats
          </Link>
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="product" value={productId} />
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto sm:self-start">
        <svg aria-hidden viewBox="0 0 24 24" className="size-5">
          <path d="M6 8h12l-1 11H7L6 8Z M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
        {pending ? "Ajout…" : "Ajouter au panier"}
      </Button>
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
    </form>
  );
}
