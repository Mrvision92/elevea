"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkUpload } from "@/lib/uploads";
import { back, requireAdminAction } from "@/components/admin/admin-server";

const MAX_BYTES = { pdf: 50 * 1024 * 1024, video: 2 * 1024 * 1024 * 1024 } as const;

/**
 * Dépôt direct vers le stockage (sans passer par le serveur, une vidéo peut peser lourd) :
 * le serveur délivre une URL d'envoi signée, à usage unique, pour un chemin qu'il choisit.
 */
export async function prepareProductUpload(kind: "pdf" | "video", size: number, mime: string): Promise<{ ok: true; path: string; token: string } | { ok: false; error: string }> {
  await requireAdminAction();
  if (kind !== "pdf" && kind !== "video") return { ok: false, error: "Type inconnu." };
  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES[kind]) {
    return { ok: false, error: kind === "pdf" ? "PDF de 50 Mo maximum." : "Vidéo de 2 Go maximum." };
  }
  const ext = kind === "pdf" ? "pdf" : mime === "video/webm" ? "webm" : "mp4";
  if (kind === "pdf" ? mime !== "application/pdf" : !["video/mp4", "video/webm"].includes(mime)) {
    return { ok: false, error: kind === "pdf" ? "Choisissez un fichier PDF." : "Choisissez une vidéo MP4 ou WebM." };
  }
  const path = `${kind}/${randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from("produits").createSignedUploadUrl(path);
  if (error || !data) return { ok: false, error: "Le stockage ne répond pas. Réessayez." };
  return { ok: true, path, token: data.token };
}

/** Vérifie le fichier déposé : il existe, et ses premiers octets correspondent bien au type annoncé. */
async function checkStoredFile(path: string, kind: "pdf" | "video"): Promise<{ size: number } | null> {
  if (!new RegExp(`^${kind}/[0-9a-f-]{36}\\.(pdf|mp4|webm)$`).test(path)) return null;
  const db = createAdminClient();
  const { data } = await db.storage.from("produits").createSignedUrl(path, 60);
  if (!data?.signedUrl) return null;
  const res = await fetch(data.signedUrl, { headers: { Range: "bytes=0-15" } });
  if (!res.ok) return null;
  const b = new Uint8Array(await res.arrayBuffer());
  const total = Number(res.headers.get("content-range")?.split("/")[1] ?? res.headers.get("content-length") ?? 0);
  const isPdf = b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;
  const isMp4 = b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
  const isWebm = b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
  if (kind === "pdf" ? !isPdf : !(isMp4 || isWebm)) {
    await db.storage.from("produits").remove([path]);
    return null;
  }
  return { size: total || 0 };
}

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/, "");

export type ProductFormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

const schema = z.object({
  id: z.union([z.string().uuid(), z.literal("")]),
  kind: z.enum(["pdf", "video"]),
  title: z.string().trim().min(3, "3 caractères minimum.").max(120),
  summary: z.string().trim().min(10, "Une phrase d'au moins 10 caractères.").max(240, "240 caractères maximum."),
  description: z.string().trim().max(4000),
  contents: z.string().max(3000),
  audience: z.string().trim().max(80),
  price: z.string().trim().regex(/^\d{1,4}([.,]\d{1,2})?$/, "Prix en euros, par ex. 4,99."),
  pages: z.string().trim().regex(/^\d{0,4}$/, "Nombre de pages."),
  duration: z.string().trim().regex(/^\d{0,5}$/),
  tone: z.enum(["violet", "lilas", "nuit"]),
  file_path: z.string().max(200),
  published: z.boolean(),
});

export async function saveProduct(_: ProductFormState, form: FormData): Promise<ProductFormState> {
  const admin = await requireAdminAction();
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const parsed = schema.safeParse({
    id: raw.id ?? "",
    kind: raw.kind,
    title: raw.title ?? "",
    summary: raw.summary ?? "",
    description: raw.description ?? "",
    contents: raw.contents ?? "",
    audience: raw.audience ?? "",
    price: raw.price ?? "",
    pages: raw.pages ?? "",
    duration: raw.duration ?? "",
    tone: raw.tone ?? "violet",
    file_path: raw.file_path ?? "",
    published: raw.published === "on",
  });
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const d = parsed.data;
  const price = Math.round(Number(d.price.replace(",", ".")) * 100);
  if (price < 50) return { fieldErrors: { price: "0,50 € minimum." } };
  const db = createAdminClient();

  const existing = d.id ? (await db.from("products").select("id, slug, file_path, cover_path, published_at, kind").eq("id", d.id).maybeSingle()).data : null;
  if (d.id && !existing) return { error: "Produit introuvable." };
  if (existing && existing.kind !== d.kind && !d.file_path) return { error: "Changer de type demande un nouveau fichier." };

  let file: { file_path: string; file_size: number } | null = null;
  if (d.file_path) {
    const checked = await checkStoredFile(d.file_path, d.kind);
    if (!checked) return { error: d.kind === "pdf" ? "Le fichier envoyé n'est pas un PDF valide." : "Le fichier envoyé n'est pas une vidéo MP4 ou WebM valide." };
    file = { file_path: d.file_path, file_size: checked.size || 1 };
  }
  // Couverture facultative : JPEG, PNG ou WebP de 5 Mo au plus (signature vérifiée).
  let coverPath: string | undefined;
  const coverFile = form.get("cover");
  if (coverFile instanceof File && coverFile.size > 0) {
    const checked = await checkUpload(coverFile, ["jpeg", "png", "webp"], 5 * 1024 * 1024);
    if (!checked.ok) return { fieldErrors: { cover: checked.error } };
    coverPath = `produits/${randomUUID()}.${checked.file.ext === "jpeg" ? "jpg" : checked.file.ext}`;
    const { error } = await db.storage.from("couvertures").upload(coverPath, checked.file.bytes, { contentType: checked.file.mime });
    if (error) return { error: "L'image n'a pas pu être enregistrée. Réessayez." };
  }
  const removeCover = raw.cover_remove === "on" && !coverPath;

  const filePath = file?.file_path ?? existing?.file_path ?? null;
  if (d.published && !filePath) return { error: "Ajoutez le fichier avant de publier." };

  const row = {
    kind: d.kind,
    title: d.title,
    summary: d.summary,
    description: d.description,
    contents: d.contents.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20),
    audience: d.audience || null,
    price_cents: price,
    pages: d.kind === "pdf" && d.pages ? Number(d.pages) : null,
    duration_seconds: d.kind === "video" && d.duration ? Number(d.duration) : null,
    tone: d.tone,
    published: d.published,
    published_at: d.published ? (existing?.published_at ?? new Date().toISOString()) : (existing?.published_at ?? null),
    ...(file ?? {}),
    ...(coverPath ? { cover_path: coverPath } : removeCover ? { cover_path: null } : {}),
  };

  let id = existing?.id;
  if (existing) {
    const { error } = await db.from("products").update(row).eq("id", existing.id);
    if (error) return { error: "Enregistrement impossible : vérifiez les champs." };
    if (file && existing.file_path && existing.file_path !== file.file_path) await db.storage.from("produits").remove([existing.file_path]);
    if ((coverPath || removeCover) && existing.cover_path) await db.storage.from("couvertures").remove([existing.cover_path]);
  } else {
    const base = slugify(d.title) || "guide";
    for (let n = 1; n < 20 && !id; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      const { data, error } = await db.from("products").insert({ ...row, slug, created_by: admin.id }).select("id").single();
      if (data) id = data.id;
      else if (error && error.code !== "23505") return { error: "Enregistrement impossible : vérifiez les champs." };
    }
    if (!id) return { error: "Choisissez un autre titre." };
  }
  await db.rpc("_audit", { p_actor: admin.id, p_action: existing ? "product.update" : "product.create", p_entity: "product", p_entity_id: id!, p_data: { title: d.title, price, published: d.published } });
  revalidatePath("/boutique", "layout");
  revalidatePath("/admin/boutique");
  back("/admin/boutique", { ok: existing ? "produit_modifie" : "produit_cree" });
}

/** Publier ou retirer de la boutique (les familles qui l'ont acheté gardent l'accès). */
export async function toggleProduct(form: FormData) {
  const admin = await requireAdminAction();
  const id = String(form.get("product") ?? "");
  const publish = form.get("publish") === "1";
  if (!/^[0-9a-f-]{36}$/.test(id)) back("/admin/boutique", { erreur: "not_found" });
  const db = createAdminClient();
  const { data: p } = await db.from("products").select("id, file_path, published_at").eq("id", id).maybeSingle();
  if (!p) back("/admin/boutique", { erreur: "not_found" });
  if (publish && !p.file_path) back("/admin/boutique", { erreur: "product_no_file" });
  await db.from("products").update({ published: publish, published_at: publish ? (p.published_at ?? new Date().toISOString()) : p.published_at }).eq("id", id);
  await db.rpc("_audit", { p_actor: admin.id, p_action: publish ? "product.publish" : "product.unpublish", p_entity: "product", p_entity_id: id, p_data: {} });
  revalidatePath("/boutique", "layout");
  back("/admin/boutique", { ok: publish ? "produit_publie" : "produit_retire" });
}
