"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import { prepareProductUpload, saveProduct, type ProductFormState } from "./actions";
import { getBrowserClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/Button";
import { Field, Select, TextArea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";

export type EditableProduct = {
  id: string;
  kind: "pdf" | "video";
  title: string;
  summary: string;
  description: string;
  contents: string[];
  audience: string | null;
  priceCents: number;
  pages: number | null;
  durationSeconds: number | null;
  tone: "violet" | "lilas" | "nuit";
  published: boolean;
  hasFile: boolean;
  coverUrl: string | null;
};

const euros = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Durée d'une vidéo locale, lue par le navigateur avant l'envoi. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      resolve(Number.isFinite(v.duration) ? Math.round(v.duration) : null);
    };
    v.onerror = () => resolve(null);
    v.src = URL.createObjectURL(file);
  });
}

/**
 * Ajout ou modification d'un produit. Le fichier part directement vers le stockage
 * (URL d'envoi signée par le serveur), puis le formulaire est enregistré avec son chemin.
 */
export function ProductForm({ product }: { product?: EditableProduct }) {
  const [state, action, saving] = useActionState<ProductFormState, FormData>(saveProduct, undefined);
  const [kind, setKind] = useState<"pdf" | "video">(product?.kind ?? "pdf");
  const [duration, setDuration] = useState(product?.durationSeconds ? String(product.durationSeconds) : "");
  const [uploading, startUpload] = useTransition();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fe = state?.fieldErrors ?? {};
  const p = product;
  const prefix = p?.id ?? "new";

  const submit = (fd: FormData) => {
    setUploadError(null);
    const file = fileRef.current?.files?.[0];
    if (!file) {
      action(fd);
      return;
    }
    startUpload(async () => {
      const prep = await prepareProductUpload(kind, file.size, file.type);
      if (!prep.ok) {
        setUploadError(prep.error);
        return;
      }
      const { error } = await getBrowserClient().storage.from("produits").uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type });
      if (error) {
        setUploadError("L'envoi du fichier a échoué. Réessayez.");
        return;
      }
      fd.set("file_path", prep.path);
      fd.delete("file");
      action(fd);
    });
  };
  const busy = uploading || saving;

  return (
    <form action={submit} className="grid gap-4">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="grid gap-4 md:grid-cols-3">
        <Select id={`${prefix}-kind`} name="kind" label="Type" value={kind} onChange={(e) => setKind(e.target.value as "pdf" | "video")}>
          <option value="pdf">Guide PDF</option>
          <option value="video">Vidéo</option>
        </Select>
        <Field id={`${prefix}-price`} name="price" label="Prix (€ TVAC)" inputMode="decimal" required defaultValue={p ? euros(p.priceCents) : kind === "video" ? "7,99" : "4,99"} error={fe.price} />
        <Select id={`${prefix}-tone`} name="tone" label="Couverture" defaultValue={p?.tone ?? "violet"}>
          <option value="violet">Violet</option>
          <option value="lilas">Lilas</option>
          <option value="nuit">Nuit</option>
        </Select>
      </div>
      <Field id={`${prefix}-title`} name="title" label="Titre" required maxLength={120} defaultValue={p?.title} error={fe.title} />
      <Field id={`${prefix}-summary`} name="summary" label="En une phrase" hint="affichée sur la carte, 240 caractères" required maxLength={240} defaultValue={p?.summary} error={fe.summary} />
      <TextArea id={`${prefix}-description`} name="description" label="Présentation" hint="facultatif · une ligne vide entre deux paragraphes" rows={4} maxLength={4000} defaultValue={p?.description} />
      <TextArea id={`${prefix}-contents`} name="contents" label="Sommaire" hint="une ligne par partie, 20 au plus" rows={4} defaultValue={p?.contents.join("\n")} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field id={`${prefix}-audience`} name="audience" label="Pour qui" hint="facultatif" placeholder="Ex. : 6e primaire" maxLength={80} defaultValue={p?.audience ?? ""} />
        {kind === "pdf" ? (
          <Field id={`${prefix}-pages`} name="pages" label="Nombre de pages" inputMode="numeric" defaultValue={p?.pages ?? ""} error={fe.pages} />
        ) : (
          <Field id={`${prefix}-duration`} name="duration" label="Durée (secondes)" hint="remplie à partir du fichier" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ""))} />
        )}
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${prefix}-file`} className="text-sm font-semibold text-ink">
          {kind === "pdf" ? "Fichier PDF" : "Fichier vidéo (MP4 ou WebM)"}
          <span className="ml-2 text-xs font-normal text-muted">{p?.hasFile ? "facultatif : remplace le fichier actuel" : "obligatoire pour publier"}</span>
        </label>
        <input
          ref={fileRef}
          id={`${prefix}-file`}
          name="file"
          type="file"
          accept={kind === "pdf" ? "application/pdf" : "video/mp4,video/webm"}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f && kind === "video") {
              const s = await readDuration(f);
              if (s) setDuration(String(s));
            }
          }}
          className="text-sm text-ink-2 file:mr-3 file:rounded-full file:border-0 file:bg-surface file:px-4 file:py-2 file:font-semibold file:text-ink"
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${prefix}-cover`} className="text-sm font-semibold text-ink">
          Image de couverture
          <span className="ml-2 text-xs font-normal text-muted">facultatif · JPEG, PNG ou WebP, 4:3, 5 Mo max. Montrez le vrai produit (pages, extrait de la vidéo).</span>
        </label>
        <div className="flex flex-wrap items-center gap-4">
          {p?.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.coverUrl} alt="" className="aspect-[4/3] w-24 rounded-xl object-cover ring-1 ring-black/5" />
          ) : null}
          <input
            id={`${prefix}-cover`}
            name="cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-invalid={fe.cover ? true : undefined}
            className="text-sm text-ink-2 file:mr-3 file:rounded-full file:border-0 file:bg-surface file:px-4 file:py-2 file:font-semibold file:text-ink"
          />
          {p?.coverUrl ? (
            <label className="flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" name="cover_remove" className="size-4 accent-[var(--color-brand)]" />
              Retirer l&apos;image
            </label>
          ) : null}
        </div>
        {fe.cover ? <p className="text-sm font-medium text-danger">{fe.cover}</p> : null}
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold text-ink">
        <input type="checkbox" name="published" defaultChecked={p?.published ?? false} className="size-4 accent-[var(--color-brand)]" />
        Publier dans la boutique
      </label>
      {uploadError || state?.error ? <Notice tone="danger" role="alert">{uploadError ?? state?.error}</Notice> : null}
      <Button type="submit" disabled={busy} className="justify-self-start">
        {uploading ? "Envoi du fichier…" : saving ? "Enregistrement…" : p ? "Enregistrer" : "Ajouter le produit"}
      </Button>
    </form>
  );
}
