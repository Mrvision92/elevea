import type { MetadataRoute } from "next";
import { demoMode, siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  // Une instance de démonstration n'est jamais indexée.
  if (demoMode) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Les règles sont des préfixes : « /prof » bloquerait aussi /professeurs, d'où « /prof/ » et « /prof$ ».
      disallow: ["/parent", "/eleve", "/prof/", "/prof$", "/admin", "/classe", "/demande", "/paiement", "/notifications", "/demo", "/api/", "/auth/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
