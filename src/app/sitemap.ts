import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { getTeachers } from "@/lib/catalog";
import { getProducts } from "@/lib/shop";

/** Régénéré toutes les heures (nouvelles fiches publiées). */
export const revalidate = 3600;

/** Pages publiques indexables ; les espaces privés et les pages de démonstration n'y figurent pas. */
const pages: { path: string; changeFrequency: "daily" | "weekly" | "monthly" | "yearly"; priority: number }[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/professeurs", changeFrequency: "daily", priority: 0.9 },
  { path: "/orientation", changeFrequency: "monthly", priority: 0.6 },
  { path: "/carte-cadeau", changeFrequency: "monthly", priority: 0.6 },
  { path: "/boutique", changeFrequency: "weekly", priority: 0.7 },
  { path: "/devenir-professeur", changeFrequency: "monthly", priority: 0.6 },
  { path: "/inscription", changeFrequency: "yearly", priority: 0.5 },
  { path: "/connexion", changeFrequency: "yearly", priority: 0.3 },
  { path: "/contact", changeFrequency: "yearly", priority: 0.3 },
  { path: "/conditions", changeFrequency: "yearly", priority: 0.2 },
  { path: "/confidentialite", changeFrequency: "yearly", priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [teachers, products] = await Promise.all([getTeachers(), getProducts()]);
  return [
    ...pages.map((p) => ({ url: `${siteUrl}${p.path}`, changeFrequency: p.changeFrequency, priority: p.priority })),
    ...teachers.map((t) => ({ url: `${siteUrl}/professeurs/${t.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((p) => ({ url: `${siteUrl}/boutique/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
