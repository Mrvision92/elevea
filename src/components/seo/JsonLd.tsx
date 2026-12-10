/**
 * Données structurées schema.org (JSON-LD), rendues côté serveur.
 *
 * JSON.stringify n'échappe pas « < » : une valeur contenant « </script> »
 * (nom, accroche d'un professeur…) fermerait la balise et injecterait du HTML.
 * « < », « > », « & » et les séparateurs U+2028/U+2029 sont donc échappés en
 * \uXXXX, ce qui laisse le JSON strictement identique une fois analysé.
 *
 * Un script `application/ld+json` n'est pas exécuté : il ne demande pas de
 * nonce dans la Content-Security-Policy.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

type Thing = { "@type": string | string[]; [key: string]: unknown };
export type JsonLdData = (Thing & { "@context": "https://schema.org" }) | { "@context": "https://schema.org"; "@graph": Thing[] };

export function JsonLd({ data }: { data: JsonLdData }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
