"use server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { TOO_MANY, clientIp, consume } from "@/lib/rate-limit";

export type OrientationState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | undefined;

export async function sendOrientation(_: OrientationState, form: FormData): Promise<OrientationState> {
  const values = Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === "string" && !k.startsWith("$"))) as Record<string, string>;
  // Champ piège invisible : rempli uniquement par des robots.
  if (values.website) return { ok: true };
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Votre nom.").max(80),
      email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200),
      level_id: z.union([z.string().uuid(), z.literal("")]),
      community: z.enum(["fr", "nl"]),
      message: z.string().trim().min(20, "Quelques phrases suffisent (20 caractères minimum).").max(1500),
    })
    .safeParse(values);
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values };
  // La limite par adresse ci-dessous se contourne en changeant d'adresse : limite aussi par visiteur.
  if (consume([{ key: `orientation:ip:${await clientIp()}`, max: 5, windowMs: 3600_000 }])) return { error: TOO_MANY, values };
  const user = await getCurrentUser();
  const db = createAdminClient();
  const { count } = await db
    .from("orientation_requests")
    .select("id", { count: "exact", head: true })
    .eq("email", parsed.data.email)
    .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
  if ((count ?? 0) >= 3) return { error: "Nous avons déjà reçu vos demandes : l'équipe vous répond rapidement.", values };
  const { error } = await db.from("orientation_requests").insert({
    user_id: user?.id ?? null,
    name: parsed.data.name,
    email: parsed.data.email,
    level_id: parsed.data.level_id || null,
    community: parsed.data.community,
    message: parsed.data.message,
  });
  if (error) return { error: "Envoi impossible. Réessayez.", values };
  await db.rpc("_notify_admins", {
    p_kind: "orientation",
    p_title: "Nouvelle demande de conseil",
    p_body: `${parsed.data.name} : ${parsed.data.message.slice(0, 160)}`,
    p_link: "/admin/suivi",
    p_dedupe: `orientation:${parsed.data.email}:${Date.now()}`,
  });
  return { ok: true };
}
