"use server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { CART_MAX, canShop, readCart, writeCart } from "@/lib/cart";
import { getProducts } from "@/lib/shop";
import { startCartCheckout } from "@/lib/payments";
import { TOO_MANY, clientIp, consume } from "@/lib/rate-limit";

export type CartState = { error?: string } | undefined;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Ajoute un produit en vente au panier (sans compte : on se connecte pour payer). */
export async function addToCart(_: CartState, form: FormData): Promise<CartState> {
  const user = await getCurrentUser();
  if (!canShop(user)) return { error: "Les achats se font depuis un compte parent." };
  const id = String(form.get("product") ?? "");
  if (!UUID.test(id) || !(await getProducts()).some((p) => p.id === id)) return { error: "Ce produit n'est plus en vente." };
  const cart = await readCart();
  if (cart.includes(id)) return undefined;
  if (cart.length >= CART_MAX) return { error: `Le panier contient déjà ${CART_MAX} produits.` };
  await writeCart([...cart, id]);
  return undefined;
}

export async function removeFromCart(form: FormData): Promise<void> {
  const id = String(form.get("product") ?? "");
  await writeCart((await readCart()).filter((x) => x !== id));
}

/** Paiement du panier : un seul paiement pour tous les produits, prix relus dans la base. */
export async function checkoutCart(): Promise<CartState> {
  const user = await getCurrentUser();
  if (!user) redirect(`/connexion?next=${encodeURIComponent("/panier")}`);
  if (user.role !== "parent") return { error: "Seul un compte parent peut acheter." };
  if (consume([{ key: `shop:user:${user.id}`, max: 20, windowMs: 3_600_000 }, { key: `shop:ip:${await clientIp()}`, max: 40, windowMs: 3_600_000 }])) {
    return { error: TOO_MANY };
  }
  const cart = await readCart();
  if (!cart.length) return { error: "Votre panier est vide." };
  const res = await startCartCheckout({ guardianId: user.id, email: user.email, productIds: cart });
  if (!res.ok) {
    if ("remove" in res && res.remove.length) await writeCart(cart.filter((id) => !res.remove.includes(id)));
    return { error: res.error };
  }
  // Le panier est vidé dès l'ouverture du paiement ; « annuler » le restaure (/panier/reprendre).
  await writeCart([]);
  redirect(res.url);
}
