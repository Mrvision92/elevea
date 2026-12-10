import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";

/** Toute action de l'administration revérifie le rôle, même derrière la mise en page protégée. */
export async function requireAdminAction(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/connexion?next=/admin");
  return user;
}

/** Redirection vers la page avec un message court (codes traduits par <Flash>). */
export function back(path: string, params: Record<string, string | undefined>): never {
  const [base, existing] = path.split("?");
  const q = new URLSearchParams(existing ?? "");
  q.delete("ok");
  q.delete("erreur");
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  redirect(s ? `${base}?${s}` : base!);
}

/** Chemin de retour interne à l'administration, transmis par un champ caché. */
export function adminReturn(raw: FormDataEntryValue | null, fallback: string): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/admin") && !v.startsWith("//") ? v : fallback;
}

type RpcResult = { ok?: boolean; error?: string; [k: string]: unknown } | null;
export function rpcError(data: unknown, error: { message: string } | null): string | null {
  if (error) return "technique";
  const r = data as RpcResult;
  if (r && r.ok === false) return r.error ?? "technique";
  return null;
}
