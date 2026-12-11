import "server-only";
import { cookies } from "next/headers";
import { siteUrl } from "@/lib/env";
import type { CurrentUser } from "@/lib/auth";
import { getLibrary, getProducts, type Product } from "@/lib/shop";

/**
 * Panier de la boutique : la liste des produits choisis, dans un cookie.
 * Il fonctionne sans compte (on se connecte au moment de payer) et ne contient
 * que des identifiants : le prix est toujours relu dans la base au paiement.
 */
export const CART_COOKIE = "panier";
export const CART_MAX = 20;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseCart(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(".").filter((id) => UUID.test(id)))].slice(0, CART_MAX);
}

export async function readCart(): Promise<string[]> {
  return parseCart((await cookies()).get(CART_COOKIE)?.value);
}

/** Écrit le panier (server action ou route handler uniquement). */
export async function writeCart(ids: string[]): Promise<void> {
  const jar = await cookies();
  const clean = parseCart(ids.join("."));
  if (!clean.length) {
    jar.delete(CART_COOKIE);
    return;
  }
  jar.set(CART_COOKIE, clean.join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure: siteUrl.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Seuls les visiteurs et les parents ont un panier (les élèves et les profs n'achètent pas). */
export const canShop = (user: CurrentUser | null) => !user || user.role === "parent";

export type Cart = {
  /** Produits en vente, dans l'ordre d'ajout. */
  items: Product[];
  /** Produits que la famille a déjà : affichés, mais hors total. */
  owned: Set<string>;
  /** À payer : produits en vente et pas encore achetés. */
  payable: Product[];
  totalCents: number;
};

export async function getCart(user: CurrentUser | null): Promise<Cart> {
  const ids = await readCart();
  if (!ids.length) return { items: [], owned: new Set(), payable: [], totalCents: 0 };
  const [catalog, library] = await Promise.all([getProducts(), user?.role === "parent" ? getLibrary(user) : Promise.resolve([])]);
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const items = ids.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  const owned = new Set(library.map((p) => p.id).filter((id) => ids.includes(id)));
  const payable = items.filter((p) => !owned.has(p.id));
  return { items, owned, payable, totalCents: payable.reduce((sum, p) => sum + p.priceCents, 0) };
}
