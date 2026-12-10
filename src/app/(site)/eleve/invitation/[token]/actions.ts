"use server";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type InviteState = { error?: string; fieldErrors?: Record<string, string>; email?: string } | undefined;

export async function acceptInvitation(_: InviteState, form: FormData): Promise<InviteState> {
  const parsed = z
    .object({
      token: z.string().min(16).max(200),
      email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200),
      password: z.string().min(8, "8 caractères minimum.").max(72),
    })
    .safeParse({ token: form.get("token"), email: form.get("email"), password: form.get("password") });
  if (!parsed.success) {
    return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), email: String(form.get("email") ?? "") };
  }
  const { token, email, password } = parsed.data;
  const db = createAdminClient();
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: inv } = await db
    .from("student_invitations")
    .select("id, used_at, revoked_at, expires_at, children!inner(first_name, student_user_id)")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!inv || inv.used_at || inv.revoked_at || Date.parse(inv.expires_at) <= Date.now() || inv.children.student_user_id) {
    return { error: "Ce lien n'est plus valable. Demande un nouveau lien à ton parent." };
  }
  // Le lien du parent vaut confirmation : l'adresse est enregistrée telle quelle.
  const { data: created, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "student" },
    user_metadata: { first_name: inv.children.first_name },
  });
  if (error || !created.user) {
    if (/already|exists|registered/i.test(error?.message ?? "")) return { fieldErrors: { email: "Cette adresse est déjà utilisée." }, email };
    if (/password/i.test(error?.message ?? "")) return { fieldErrors: { password: "Mot de passe trop faible." }, email };
    return { error: "Impossible de créer le compte. Réessaie.", email };
  }
  const { data: linked } = await db.rpc("link_student_account", { p_token_hash: hash, p_user: created.user.id });
  if (!(linked as { ok?: boolean } | null)?.ok) {
    await db.auth.admin.deleteUser(created.user.id);
    return { error: "Ce lien n'est plus valable. Demande un nouveau lien à ton parent." };
  }
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password });
  redirect("/eleve");
}
