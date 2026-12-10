import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/parent", "/eleve", "/prof", "/admin", "/classe", "/compte"];

const isDev = process.env.NODE_ENV === "development";
const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321");
/** API REST, Auth et Storage de Supabase, et son temps réel (WebSocket sur la même origine). */
const supabaseHttp = supabase.origin;
const supabaseWs = supabase.origin.replace(/^http/, "ws");
const httpsSite = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

/**
 * Politique de sécurité du contenu, avec un nonce par requête (voir le guide
 * « Content Security Policy » de Next.js) : seuls les scripts portant le nonce,
 * et ceux qu'ils chargent ('strict-dynamic'), s'exécutent. Next.js lit le nonce
 * dans l'en-tête de la requête et l'ajoute à ses propres scripts.
 *
 * - styles : 'unsafe-inline', car les composants utilisent l'attribut style ;
 * - images : next/image passe par /_next/image ; Supabase Storage reste permis ;
 * - connect : Supabase (REST + WebSocket du temps réel) ; en développement, le
 *   WebSocket du rechargement à chaud ;
 * - form-action : Stripe Checkout, car sans JavaScript l'achat de crédits est
 *   un envoi de formulaire suivi d'une redirection vers checkout.stripe.com.
 */
function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseHttp}`,
    "font-src 'self'",
    // Vidéos de la boutique : URL signées du stockage Supabase.
    `media-src 'self' blob: ${supabaseHttp}`,
    `connect-src 'self' ${supabaseHttp} ${supabaseWs}${isDev ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
    "frame-src 'none'",
    // Web app : service worker (/sw.js) et manifeste servis par le site.
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
    ...(httpsSite && !isDev ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/**
 * Rafraîchit la session Supabase à chaque requête, redirige vers la
 * connexion pour les espaces privés (en conservant la page demandée) et pose
 * la politique de sécurité du contenu.
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);

  // En-têtes de requête recalculés à chaque fois : ils incluent les cookies rafraîchis.
  const forward = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("content-security-policy", csp);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };
  let response = forward();
  let noStore: Record<string, string> = {};

  const supabaseClient = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = forward();
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          // Une réponse qui pose des cookies de session ne doit jamais être mise en cache.
          noStore = { ...noStore, ...headers };
        },
      },
    },
  );

  const { data } = await supabaseClient.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(`${p}/`));
  const isInvitation = path.startsWith("/eleve/invitation/");

  if (isProtected && !isInvitation && !data?.claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    url.searchParams.set("next", path + request.nextUrl.search);
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    for (const [key, value] of Object.entries(noStore)) redirect.headers.set(key, value);
    return redirect;
  }

  response.headers.set("Content-Security-Policy", csp);
  for (const [key, value] of Object.entries(noStore)) response.headers.set(key, value);

  // Les espaces privés ne sont jamais indexés.
  if (isProtected || path.startsWith("/demande") || path.startsWith("/paiement") || path.startsWith("/demo")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico)$).*)"],
};
