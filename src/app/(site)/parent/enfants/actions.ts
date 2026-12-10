"use server";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";

export type ChildState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; link?: string; childId?: string } | undefined;

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Anniversaire facultatif : jour et mois ensemble, date valide (29 février accepté). */
function readBirthday(form: FormData): { birth_day: number | null; birth_month: number | null } | { error: string } {
  const day = Number(form.get("birth_day") || 0);
  const month = Number(form.get("birth_month") || 0);
  if (!day && !month) return { birth_day: null, birth_month: null };
  if (!Number.isInteger(day) || !Number.isInteger(month) || month < 1 || month > 12 || day < 1 || day > DAYS_IN_MONTH[month - 1]!) {
    return { error: "Choisissez le jour et le mois de l'anniversaire." };
  }
  return { birth_day: day, birth_month: month };
}

async function parent() {
  const user = await getCurrentUser();
  return user?.role === "parent" ? user : null;
}

export async function addChild(_: ChildState, form: FormData): Promise<ChildState> {
  const user = await parent();
  if (!user) return { error: "Session expirée." };
  const parsed = z
    .object({
      first_name: z.string().trim().min(1, "Prénom requis.").max(40, "40 caractères maximum."),
      level_id: z.string().uuid("Choisissez l'année."),
      community: z.enum(["fr", "nl"], { error: "Choisissez l'enseignement." }),
      region_id: z.union([z.string().uuid(), z.literal("")]),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const birthday = readBirthday(form);
  if ("error" in birthday) return { fieldErrors: { birthday: birthday.error } };
  const db = createAdminClient();
  const { count } = await db.from("children").select("id", { count: "exact", head: true }).eq("guardian_id", user.id).is("archived_at", null);
  if ((count ?? 0) >= 8) return { error: "8 enfants maximum par compte famille." };
  const { error } = await db.from("children").insert({
    guardian_id: user.id,
    first_name: parsed.data.first_name,
    level_id: parsed.data.level_id,
    community: parsed.data.community,
    region_id: parsed.data.region_id || null,
    ...birthday,
  });
  if (error) return { error: "Impossible d'ajouter cet enfant." };
  revalidatePath("/parent", "layout");
  const next = safeNext(form.get("next"), "");
  if (next) redirect(next);
  return { ok: true };
}

export async function updateChild(_: ChildState, form: FormData): Promise<ChildState> {
  const user = await parent();
  if (!user) return { error: "Session expirée." };
  const parsed = z
    .object({ child: z.string().uuid(), level_id: z.string().uuid(), community: z.enum(["fr", "nl"]), region_id: z.union([z.string().uuid(), z.literal("")]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Vérifiez l'année et l'enseignement." };
  const birthday = readBirthday(form);
  if ("error" in birthday) return { error: birthday.error };
  const db = createAdminClient();
  // Une année modifiée ne doit pas contredire une demande active (le groupe est d'une seule année).
  const { count } = await db
    .from("course_requests")
    .select("id", { count: "exact", head: true })
    .eq("child_id", parsed.data.child)
    .in("status", ["pending", "accepted"]);
  const { data: current } = await db.from("children").select("level_id, community").eq("id", parsed.data.child).eq("guardian_id", user.id).maybeSingle();
  if (!current) return { error: "Enfant introuvable." };
  if ((count ?? 0) > 0 && (current.level_id !== parsed.data.level_id || current.community !== parsed.data.community)) {
    return { error: "Année ou enseignement non modifiable tant qu'une demande est active." };
  }
  await db
    .from("children")
    .update({ level_id: parsed.data.level_id, community: parsed.data.community, region_id: parsed.data.region_id || null, ...birthday })
    .eq("id", parsed.data.child)
    .eq("guardian_id", user.id);
  revalidatePath("/parent", "layout");
  return { ok: true };
}

/** Lien d'accès élève : jeton aléatoire montré une seule fois, seule son empreinte est stockée. */
export async function createInvitation(_: ChildState, form: FormData): Promise<ChildState> {
  const user = await parent();
  if (!user) return { error: "Session expirée." };
  const child = z.string().uuid().safeParse(form.get("child"));
  if (!child.success) return { error: "Enfant introuvable." };
  const db = createAdminClient();
  const { data: kid } = await db.from("children").select("id, student_user_id").eq("id", child.data).eq("guardian_id", user.id).is("archived_at", null).maybeSingle();
  if (!kid) return { error: "Enfant introuvable." };
  if (kid.student_user_id) return { error: "Cet enfant a déjà son accès." };
  const now = new Date().toISOString();
  await db.from("student_invitations").update({ revoked_at: now }).eq("child_id", kid.id).is("used_at", null).is("revoked_at", null);
  const token = randomBytes(24).toString("base64url");
  const { error } = await db.from("student_invitations").insert({
    child_id: kid.id,
    created_by: user.id,
    token_hash: createHash("sha256").update(token).digest("hex"),
    expires_at: new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
  });
  if (error) return { error: "Impossible de créer le lien." };
  revalidatePath("/parent/enfants");
  return { ok: true, childId: kid.id, link: `${siteUrl}/eleve/invitation/${token}` };
}

export async function archiveChild(_: ChildState, form: FormData): Promise<ChildState> {
  const user = await parent();
  if (!user) return { error: "Session expirée." };
  const child = z.string().uuid().safeParse(form.get("child"));
  if (!child.success) return { error: "Enfant introuvable." };
  const db = createAdminClient();
  const { count } = await db
    .from("course_requests")
    .select("id, courses!inner(status)", { count: "exact", head: true })
    .eq("child_id", child.data)
    .in("status", ["pending", "accepted"])
    .in("courses.status", ["forming", "confirmed"]);
  if ((count ?? 0) > 0) return { error: "Retirez d'abord les demandes en cours de cet enfant." };
  await db.from("children").update({ archived_at: new Date().toISOString() }).eq("id", child.data).eq("guardian_id", user.id);
  await db.from("student_invitations").update({ revoked_at: new Date().toISOString() }).eq("child_id", child.data).is("used_at", null).is("revoked_at", null);
  revalidatePath("/parent", "layout");
  return { ok: true };
}
