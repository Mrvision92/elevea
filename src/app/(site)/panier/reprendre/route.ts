import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readCart, writeCart } from "@/lib/cart";
import { abandonCartPayment } from "@/lib/payments";

/**
 * Retour sans payer (annulation, refus, paiement laissé en plan) : le paiement est
 * clos et ses produits reviennent dans le panier, puis on affiche le panier.
 */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("paiement") ?? "";
  const reason = request.nextUrl.searchParams.get("motif") === "refus" ? "refuse" : "annule";
  const user = await getCurrentUser();
  if (user?.role === "parent" && /^[0-9a-f-]{36}$/.test(id)) {
    const back = await abandonCartPayment(id, user.id);
    if (back.length) await writeCart([...(await readCart()), ...back]);
  }
  const url = request.nextUrl.clone();
  url.pathname = "/panier";
  url.search = `?${reason}=1`;
  return NextResponse.redirect(url, 303);
}
