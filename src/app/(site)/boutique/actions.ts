"use server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { startProductCheckout } from "@/lib/payments";
import { TOO_MANY, clientIp, consume } from "@/lib/rate-limit";

export type BuyState = { error?: string } | undefined;

/** Achat d'un guide ou d'une vidéo : le prix vient de la base, jamais du formulaire. */
export async function buyProduct(_: BuyState, form: FormData): Promise<BuyState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "parent") return { error: "Connectez-vous avec un compte parent pour acheter." };
  const productId = String(form.get("product") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(productId)) return { error: "Produit inconnu." };
  if (consume([{ key: `shop:user:${user.id}`, max: 20, windowMs: 3_600_000 }, { key: `shop:ip:${await clientIp()}`, max: 40, windowMs: 3_600_000 }])) {
    return { error: TOO_MANY };
  }
  const res = await startProductCheckout({ guardianId: user.id, email: user.email, productId });
  if (!res.ok) return { error: res.error };
  redirect(res.url);
}
