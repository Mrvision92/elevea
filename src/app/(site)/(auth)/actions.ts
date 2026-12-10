"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeForRole } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { m } from "@/i18n";
import { checkUpload, storageName } from "@/lib/uploads";
import { TOO_MANY, clientIp, consume, hit, isLimited, reset } from "@/lib/rate-limit";

export type AuthState =
  | { error?: string; fieldErrors?: Record<string, string>; ok?: boolean; email?: string; values?: Record<string, string> }
  | undefined;

/** Valeurs texte renvoyées au formulaire pour ne rien perdre après une erreur (jamais le mot de passe). */
function keep(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && k !== "password" && !k.startsWith("$")) out[k] = v.slice(0, 2000);
  return out;
}

const email = z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200);
const password = z.string().min(8, "8 caractères minimum.").max(72);

const MIN = 60_000;
/** Limites par visiteur : Supabase ne voit que l'IP du serveur Next (voir src/lib/rate-limit.ts). */
const signUpLimit = (ip: string) => [{ key: `signup:ip:${ip}`, max: 10, windowMs: 60 * MIN }];
const mailLimit = (ip: string, address: string) => [
  { key: `mail:ip:${ip}`, max: 10, windowMs: 15 * MIN },
  { key: `mail:email:${address}`, max: 3, windowMs: 15 * MIN },
];

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "Mot de passe requis.") }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  // Seuls les échecs comptent : par visiteur et par compte visé.
  const failures = [
    { key: `signin:ip:${await clientIp()}`, max: 30, windowMs: 15 * MIN },
    { key: `signin:email:${parsed.data.email}`, max: 10, windowMs: 15 * MIN },
  ];
  if (isLimited(failures)) return { error: TOO_MANY };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: m.auth.emailNotConfirmed, email: parsed.data.email };
    hit(failures);
    return { error: m.auth.invalidCredentials };
  }
  reset([failures[1]!.key]);
  const { data: profile } = await createAdminClient().from("profiles").select("role").eq("id", data.user.id).single();
  const fallback = profile ? homeForRole[profile.role] : "/";
  redirect(safeNext(form.get("next"), fallback));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const role = form.get("role") === "teacher" ? "teacher" : "parent";
  const parsed = z
    .object({
      first_name: z.string().trim().min(1, "Prénom requis.").max(60),
      last_name: z.string().trim().min(1, "Nom requis.").max(80),
      email,
      password,
    })
    .safeParse({
      first_name: form.get("first_name"),
      last_name: form.get("last_name"),
      email: form.get("email"),
      password: form.get("password"),
    });
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values: keep(form) };
  const next = safeNext(form.get("next"), role === "teacher" ? "/prof/profil" : "/parent");
  if (consume(signUpLimit(await clientIp()))) return { error: TOO_MANY, values: keep(form) };
  const supabase = await createClient();
  // Code de parrainage : vérifié et rattaché par la base à la création du compte (parents uniquement).
  const referral = String(form.get("referral_code") ?? "").trim().toUpperCase();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}${next}`,
      data: {
        first_name: parsed.data.first_name,
        last_name: parsed.data.last_name,
        role,
        ...(role === "parent" && /^[A-Z2-9]{6}$/.test(referral) ? { referral_code: referral } : {}),
      },
    },
  });
  if (error) {
    if (error.code === "user_already_exists" || /already/i.test(error.message)) {
      return { error: "Un compte existe déjà avec cette adresse. Connectez-vous ou réinitialisez votre mot de passe.", values: keep(form) };
    }
    if (error.code === "weak_password") return { fieldErrors: { password: "Mot de passe trop faible." }, values: keep(form) };
    return { error: m.common.error, values: keep(form) };
  }
  redirect(`/verifier-email?email=${encodeURIComponent(parsed.data.email)}&next=${encodeURIComponent(next)}`);
}

export async function resendConfirmation(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Adresse e-mail invalide." };
  if (consume(mailLimit(await clientIp(), parsed.data))) return { error: TOO_MANY };
  const next = safeNext(form.get("next"), "/");
  const supabase = await createClient();
  await supabase.auth.resend({ type: "signup", email: parsed.data, options: { emailRedirectTo: `${siteUrl}${next}` } });
  return { ok: true };
}

export async function requestPasswordReset(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { fieldErrors: { email: "Adresse e-mail invalide." } };
  if (consume(mailLimit(await clientIp(), parsed.data))) return { fieldErrors: { email: TOO_MANY } };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/nouveau-mot-de-passe` });
  // Même réponse que le compte existe ou non.
  return { ok: true };
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return { fieldErrors: { password: parsed.error.issues[0]!.message } };
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Le lien a expiré. Demandez un nouveau lien." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { error: error.code === "same_password" ? "Choisissez un mot de passe différent de l'ancien." : m.common.error };
  const { data: profile } = await createAdminClient().from("profiles").select("role").eq("id", userData.user.id).single();
  redirect(profile ? homeForRole[profile.role] : "/");
}

const currentYear = new Date().getFullYear();

/**
 * Candidature professeur : le compte n'est créé qu'avec une certification
 * (fichier + intitulé) et une expérience décrite. L'équipe vérifie la pièce
 * avant toute publication de la fiche.
 */
export async function signUpTeacher(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z
    .object({
      first_name: z.string().trim().min(1, "Prénom requis.").max(60),
      last_name: z.string().trim().min(1, "Nom requis.").max(80),
      email,
      password,
      certification_title: z.string().trim().min(3, "Intitulé de la certification requis.").max(160),
      certification_issuer: z.string().trim().min(2, "Établissement ou organisme requis.").max(160),
      certification_year: z.coerce.number({ error: "Année invalide." }).int().min(1960, "Année invalide.").max(currentYear, "Année invalide."),
      valid_until: z
        .string()
        .trim()
        .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Date invalide.")
        .refine((v) => !v || v >= new Date().toISOString().slice(0, 10), "Cette certification n'est plus valable."),
      experience_years: z.coerce.number({ error: "Nombre d'années requis." }).int().min(0, "Valeur invalide.").max(60, "Valeur invalide."),
      experience: z.string().trim().min(80, "Décrivez votre expérience en quelques phrases (80 caractères minimum).").max(1500),
    })
    .safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  const fieldErrors: Record<string, string> = parsed.success
    ? {}
    : Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
  const file = await checkUpload(form.get("certification_file"), ["pdf", "jpeg", "png"]);
  if (!file.ok) fieldErrors.certification_file = file.error;
  if (form.get("honest") !== "on") fieldErrors.honest = "Cochez la case pour confirmer.";
  if (!parsed.success || !file.ok || Object.keys(fieldErrors).length) return { fieldErrors, values: keep(form) };
  const d = parsed.data;
  if (consume(signUpLimit(await clientIp()))) return { error: TOO_MANY, values: keep(form) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      emailRedirectTo: `${siteUrl}/prof/profil`,
      data: { first_name: d.first_name, last_name: d.last_name, role: "teacher" },
    },
  });
  if (error || !data.user) {
    if (error?.code === "weak_password") return { fieldErrors: { password: "Mot de passe trop faible." }, values: keep(form) };
    if (error?.code === "user_already_exists") return { error: "Un compte existe déjà avec cette adresse.", values: keep(form) };
    return { error: m.common.error, values: keep(form) };
  }
  // Adresse déjà inscrite : Supabase renvoie un utilisateur sans identité.
  if (!data.user.identities?.length) return { error: "Un compte existe déjà avec cette adresse. Connectez-vous pour compléter votre fiche.", values: keep(form) };

  const uid = data.user.id;
  const admin = createAdminClient();
  const path = `${uid}/${storageName("certification", file.file.ext)}`;
  const up = await admin.storage.from("justificatifs").upload(path, file.file.bytes, { contentType: file.file.mime, upsert: false });
  if (up.error) return { error: "Le compte est créé mais le fichier n'a pas pu être enregistré. Connectez-vous pour le déposer à nouveau." };
  await admin.from("teacher_documents").insert({
    teacher_id: uid,
    kind: "certification",
    label: d.certification_title,
    storage_path: path,
    mime: file.file.mime,
    size_bytes: file.file.size,
    valid_until: d.valid_until || null,
  });
  await admin
    .from("teacher_profiles")
    .update({
      certification_title: d.certification_title,
      certification_issuer: d.certification_issuer,
      certification_year: d.certification_year,
      experience_years: d.experience_years,
      experience: d.experience,
    })
    .eq("user_id", uid);
  await admin.rpc("_notify_admins", {
    p_kind: "teacher_signup",
    p_title: "Nouvelle candidature professeur",
    p_body: `${d.first_name} ${d.last_name} : ${d.certification_title}.`,
    p_link: "/admin/professeurs",
    p_dedupe: `teacher_signup:${uid}`,
  });
  redirect(`/verifier-email?prof=1&email=${encodeURIComponent(d.email)}&next=${encodeURIComponent("/prof/profil")}`);
}
