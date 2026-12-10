import "server-only";
import { randomUUID } from "node:crypto";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

type Kind = "pdf" | "jpeg" | "png" | "webp";
const signatures: Record<Kind, { mime: string; ext: string; test: (b: Uint8Array) => boolean }> = {
  pdf: { mime: "application/pdf", ext: "pdf", test: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d },
  jpeg: { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { mime: "image/png", ext: "png", test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  webp: {
    mime: "image/webp",
    ext: "webp",
    test: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
};

export type CheckedFile = { bytes: Uint8Array; mime: string; ext: string; size: number; name: string };

/**
 * Vérifie un fichier reçu par formulaire : présence, taille et type réel
 * (signature des premiers octets, pas l'extension ni le type annoncé).
 */
export async function checkUpload(
  value: FormDataEntryValue | null,
  allowed: Kind[],
  maxBytes = MAX_UPLOAD_BYTES,
): Promise<{ ok: true; file: CheckedFile } | { ok: false; error: string }> {
  if (!value || typeof value === "string" || value.size === 0) return { ok: false, error: "Ajoutez le fichier." };
  if (value.size > maxBytes) return { ok: false, error: `Fichier trop lourd (${Math.round(maxBytes / 1024 / 1024)} Mo maximum).` };
  const bytes = new Uint8Array(await value.arrayBuffer());
  const kind = allowed.find((k) => signatures[k].test(bytes));
  if (!kind) {
    const list = allowed.map((k) => (k === "jpeg" ? "JPG" : k.toUpperCase())).join(", ");
    return { ok: false, error: `Format non accepté. Formats possibles : ${list}.` };
  }
  return {
    ok: true,
    file: { bytes, mime: signatures[kind].mime, ext: signatures[kind].ext, size: value.size, name: value.name.slice(0, 120) },
  };
}

export function storageName(prefix: string, ext: string) {
  return `${prefix}-${randomUUID()}.${ext}`;
}
