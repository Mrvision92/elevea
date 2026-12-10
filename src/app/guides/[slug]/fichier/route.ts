import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { signedProductUrl } from "@/lib/shop";

/**
 * Fichier d'un guide acheté : lien signé de courte durée, seulement pour la famille
 * qui y a accès (parent acheteur ou élève rattaché). ?telecharger=1 force le téléchargement.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/guides/[slug]/fichier">) {
  const { slug } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL(`/connexion?next=${encodeURIComponent(`/boutique/${slug}`)}`, request.url));
  const url = await signedProductUrl(user, slug, { download: request.nextUrl.searchParams.get("telecharger") === "1" });
  if (!url) return new NextResponse("Accès refusé ou fichier introuvable.", { status: 404, headers: { "Cache-Control": "no-store" } });
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
