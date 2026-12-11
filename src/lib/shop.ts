import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { CurrentUser } from "@/lib/auth";
import { formatDuration } from "@/lib/format";

/** Boutique : guides PDF et vidéos, payés en euros (pas en crédits). */
export type ProductKind = "pdf" | "video";
export type ProductTone = "violet" | "lilas" | "nuit";

export type Product = {
  id: string;
  slug: string;
  kind: ProductKind;
  title: string;
  summary: string;
  description: string;
  contents: string[];
  audience: string | null;
  priceCents: number;
  pages: number | null;
  durationSeconds: number | null;
  tone: ProductTone;
  /** Image de couverture publique (aperçu réel du produit), sinon couverture typographique. */
  coverUrl: string | null;
};

/** Colonnes publiques : jamais le chemin du fichier. */
export const PRODUCT_COLUMNS =
  "id, slug, kind, title, summary, description, contents, audience, price_cents, pages, duration_seconds, tone, cover_path" as const;

type Row = {
  id: string;
  slug: string;
  kind: string;
  title: string;
  summary: string;
  description: string;
  contents: string[];
  audience: string | null;
  price_cents: number;
  pages: number | null;
  duration_seconds: number | null;
  tone: string;
  cover_path: string | null;
};

export const coverUrl = (path: string | null) => (path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/couvertures/${path}` : null);

export const mapProduct = (r: Row): Product => ({
  id: r.id,
  slug: r.slug,
  kind: r.kind as ProductKind,
  title: r.title,
  summary: r.summary,
  description: r.description,
  contents: r.contents ?? [],
  audience: r.audience,
  priceCents: r.price_cents,
  pages: r.pages,
  durationSeconds: r.duration_seconds,
  tone: r.tone as ProductTone,
  coverUrl: coverUrl(r.cover_path),
});

/** Libellé d'un paiement de la boutique : « Titre » ou « Titre + 2 autres ». */
export function cartLabel(items: { title: string }[] | null | undefined, fallback = "Guide"): string {
  const list = items ?? [];
  if (!list.length) return fallback;
  const rest = list.length - 1;
  return rest ? `${list[0].title} + ${rest} autre${rest > 1 ? "s" : ""}` : list[0].title;
}

/** « PDF · 12 pages » ou « Vidéo · 9 min ». */
export function productFormat(p: Pick<Product, "kind" | "pages" | "durationSeconds">): string {
  if (p.kind === "video") {
    const s = p.durationSeconds ?? 0;
    const len = s >= 60 ? formatDuration(Math.round(s / 60)) : s ? `${s} s` : "";
    return len ? `Vidéo · ${len}` : "Vidéo";
  }
  return p.pages ? `PDF · ${p.pages} page${p.pages > 1 ? "s" : ""}` : "PDF";
}

/** Catalogue publié (lecture anonyme, RLS). */
export const getProducts = cache(async (): Promise<Product[]> => {
  const { data } = await createPublicClient().from("products").select(PRODUCT_COLUMNS).eq("published", true).order("published_at", { ascending: false });
  return (data ?? []).map(mapProduct);
});

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { data } = await createPublicClient().from("products").select(PRODUCT_COLUMNS).eq("slug", slug).eq("published", true).maybeSingle();
  return data ? mapProduct(data) : null;
});

export type LibraryItem = Product & { grantedAt: string };

/**
 * Produits de la famille : ceux du parent, ou ceux du parent de l'élève (RLS sur product_access).
 * Un produit retiré du catalogue reste accessible à ceux qui l'ont acheté.
 */
export const getLibrary = cache(async (user: CurrentUser): Promise<LibraryItem[]> => {
  if (user.role !== "parent" && user.role !== "student") return [];
  const db = await createClient();
  const { data: access } = await db.from("product_access").select("product_id, granted_at").is("revoked_at", null).order("granted_at", { ascending: false });
  if (!access?.length) return [];
  const { data: products } = await createAdminClient().from("products").select(PRODUCT_COLUMNS).in("id", access.map((a) => a.product_id));
  const byId = new Map((products ?? []).map((p) => [p.id, mapProduct(p)]));
  const seen = new Set<string>();
  return access.flatMap((a) => {
    const p = byId.get(a.product_id);
    if (!p || seen.has(p.id)) return [];
    seen.add(p.id);
    return [{ ...p, grantedAt: a.granted_at }];
  });
});

/** Un produit (même retiré du catalogue) si la famille y a accès. */
export async function getOwnedProduct(user: CurrentUser, slug: string): Promise<Product | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  return (await getLibrary(user)).find((p) => p.slug === slug) ?? null;
}

/**
 * URL signée du fichier, après vérification de l'accès.
 * Lecture : 10 min pour un PDF ; 4 h pour une vidéo (le lecteur relit le fichier par morceaux).
 */
export async function signedProductUrl(user: CurrentUser, slug: string, opts: { download?: boolean } = {}): Promise<string | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const db = createAdminClient();
  const { data: p } = await db.from("products").select("id, slug, kind, file_path").eq("slug", slug).maybeSingle();
  if (!p?.file_path) return null;
  const { data: allowed } = await db.rpc("can_access_product", { p_user: user.id, p_product: p.id });
  if (!allowed) return null;
  const ext = p.file_path.split(".").pop() ?? (p.kind === "video" ? "mp4" : "pdf");
  const { data } = await db.storage
    .from("produits")
    .createSignedUrl(p.file_path, p.kind === "video" ? 4 * 3600 : 600, opts.download ? { download: `${p.slug}.${ext}` } : undefined);
  return data?.signedUrl ?? null;
}
