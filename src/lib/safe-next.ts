/**
 * N'accepte qu'un chemin interne comme destination après connexion.
 *
 * La valeur est résolue comme le ferait le navigateur (URL WHATWG) : les
 * tabulations et retours à la ligne sont supprimés, « \ » vaut « / » et les
 * segments « . » sont normalisés. Sans cela, « /\t/site.tld » ou « /.//site.tld »
 * passeraient un simple test de préfixe et deviendraient « //site.tld »,
 * c'est-à-dire une redirection vers un autre site.
 */
export function safeNext(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || !raw || raw.length > 2000) return fallback;
  // Caractères de contrôle (dont tabulation et retour à la ligne) : refusés d'emblée.
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  const isAbsolute = /^https?:\/\//i.test(raw);
  if (!isAbsolute && (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\"))) return fallback;
  let site: URL;
  let url: URL;
  try {
    site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
    url = new URL(raw, site);
  } catch {
    return fallback;
  }
  if (url.origin !== site.origin) return fallback;
  const path = url.pathname + url.search + url.hash;
  // Après normalisation, un chemin ne doit jamais devenir une URL relative au protocole.
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  return path;
}
