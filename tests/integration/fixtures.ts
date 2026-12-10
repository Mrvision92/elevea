/**
 * Données de test isolées, créées dans le Supabase LOCAL via les vraies
 * fonctions métier. Chaque appel utilise un suffixe unique : les tests
 * n'altèrent pas les comptes de démonstration.
 */
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";

config({ path: ".env.local", quiet: true });

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  throw new Error(`Les tests d'intégration ne s'exécutent que sur Supabase local (reçu : ${url}).`);
}

export type DB = SupabaseClient<Database>;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin: DB = createClient<Database>(url, secret, opts);
export const PASSWORD = "Test-Integration-2026!";

let ref: { L: Record<string, string>; S: Record<string, string>; R: Record<string, string> } | null = null;
export async function reference() {
  if (ref) return ref;
  const [l, s, r] = await Promise.all([
    admin.from("levels").select("id, slug"),
    admin.from("subjects").select("id, slug"),
    admin.from("regions").select("id, slug"),
  ]);
  ref = {
    L: Object.fromEntries((l.data ?? []).map((x) => [x.slug, x.id])),
    S: Object.fromEntries((s.data ?? []).map((x) => [x.slug, x.id])),
    R: Object.fromEntries((r.data ?? []).map((x) => [x.slug, x.id])),
  };
  return ref;
}

export function data<T>(res: { data: T; error: { message: string } | null }, label = "requête"): NonNullable<T> {
  if (res.error) throw new Error(`${label} : ${res.error.message}`);
  return res.data as NonNullable<T>;
}

export async function rpc<T = Record<string, unknown>>(fn: string, args: Record<string, unknown>): Promise<T> {
  // Les fonctions métier ne sont exécutables que par le rôle serveur.
  const res = await (admin.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);
  if (res.error) throw new Error(`${fn} : ${res.error.message}`);
  return res.data as T;
}

const tag = () => randomUUID().slice(0, 8);

export async function createUser(kind: "parent" | "teacher" | "student" | "admin", first = "Test") {
  const email = `${kind}-${tag()}@integration.test`;
  const meta: Record<string, string> = { first_name: first, last_name: "Integration" };
  if (kind === "teacher") meta.role = "teacher";
  const appMeta: Record<string, string> = kind === "student" ? { role: "student" } : kind === "admin" ? { role: "admin" } : {};
  const res = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: meta, app_metadata: appMeta });
  if (res.error) throw new Error(res.error.message);
  return { id: res.data.user.id, email };
}

/** Client connecté (clé publique + RLS), comme dans le navigateur. */
export async function signIn(email: string): Promise<DB> {
  const c = createClient<Database>(url, publishable, opts);
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`connexion ${email} : ${error.message}`);
  return c;
}

export async function approvedTeacher() {
  const { L, S, R } = await reference();
  const adminUser = await createUser("admin");
  const t = await createUser("teacher", "Prof");
  data(
    await admin
      .from("teacher_profiles")
      .update({
        slug: `test-${tag()}`,
        display_name: "Prof T.",
        headline: "Mathématiques au premier degré",
        bio: "Professeure de mathématiques depuis dix ans, j'accompagne des groupes de quatre élèves avec une méthode explicite et des exercices progressifs.",
        subject_ids: [S["fr-s-mathematiques"]],
        level_ids: [L["1s"], L["2s"]],
        region_id: R.namur,
        city: "Namur",
        experience_years: 10,
        experience: "Dix ans d'enseignement des mathématiques en secondaire inférieur, remédiation en petits groupes et préparation au CE1D.",
        certification_title: "AESI mathématiques",
        certification_issuer: "Haute École de test",
        certification_year: 2015,
      })
      .eq("user_id", t.id),
    "profil prof",
  );
  const doc = data(
    await admin
      .from("teacher_documents")
      .insert({ teacher_id: t.id, kind: "certification", label: "AESI", storage_path: `${t.id}/cert.pdf`, mime: "application/pdf" })
      .select("id")
      .single(),
    "document",
  );
  await rpc("submit_teacher_application", { p_teacher: t.id });
  await rpc("verify_teacher_document", { p_document: doc.id, p_actor: adminUser.id, p_status: "verified", p_valid_until: null, p_note: "" });
  await rpc("review_teacher", { p_teacher: t.id, p_actor: adminUser.id, p_decision: "approve", p_note: "" });
  return { ...t, adminId: adminUser.id };
}

/** Une famille (parent + enfant en 2e secondaire) avec `credits` crédits payés. */
export async function family(credits: number, opts: { studentAccount?: boolean } = {}) {
  const { L, R } = await reference();
  const parent = await createUser("parent", "Parent");
  const child = data(
    await admin.from("children").insert({ guardian_id: parent.id, first_name: "Élève", level_id: L["2s"], region_id: R.namur, community: "fr" }).select("id").single(),
    "enfant",
  );
  let student: { id: string; email: string } | null = null;
  if (opts.studentAccount) {
    student = await createUser("student", "Élève");
    data(await admin.from("children").update({ student_user_id: student.id }).eq("id", child.id), "lien élève");
  }
  if (credits > 0) await buyCredits(parent.id, credits);
  return { parent, childId: child.id, student };
}

export async function buyCredits(guardianId: string, credits: number) {
  const price = data(await admin.from("app_settings").select("credit_price_cents").single(), "settings").credit_price_cents;
  const pay = data(
    await admin
      .from("payments")
      .insert({ guardian_id: guardianId, credits, unit_price_cents: price, amount_cents: credits * price, provider: "demo", provider_session_id: `test_${tag()}`, status: "pending" })
      .select("id, amount_cents")
      .single(),
    "paiement",
  );
  const res = await rpc<{ outcome: string }>("confirm_credit_purchase", { p_payment: pay.id, p_amount: pay.amount_cents, p_currency: "eur", p_provider_payment_id: `pi_${tag()}`, p_method: "card:visa" });
  return { paymentId: pay.id, amount: pay.amount_cents, outcome: res.outcome };
}

export async function balance(guardianId: string) {
  return data(await admin.from("credit_accounts").select("available, reserved").eq("guardian_id", guardianId).single(), "solde");
}

/** Cours ouvert dans un futur lointain (créneau unique par test). */
export async function openCourse(teacherId: string, daysAhead = 30 + Math.floor(Math.random() * 300)) {
  const HOUR = 3600_000;
  const start = Math.floor((Date.now() + daysAhead * 24 * HOUR) / HOUR) * HOUR + Math.floor(Math.random() * 6) * 4 * HOUR;
  const c = data(
    await admin
      .from("courses")
      .insert({
        teacher_id: teacherId,
        starts_at: new Date(start).toISOString(),
        ends_at: new Date(start + 2 * HOUR).toISOString(),
        deadline_at: new Date(start - 24 * HOUR).toISOString(),
      })
      .select("id")
      .single(),
    "cours",
  );
  return c.id;
}

export async function requestCourse(courseId: string, childId: string, actor: string) {
  const { S } = await reference();
  return rpc<{ ok: boolean; error?: string; request_id?: string; credits?: number; needed?: number }>("request_course", { p_course: courseId, p_child: childId, p_subject: S["fr-s-mathematiques"], p_actor: actor, p_note: "" });
}

export async function decide(requestId: string, teacherId: string, accept: boolean) {
  return rpc<{ ok: boolean; error?: string; validated?: boolean }>("decide_request", { p_request: requestId, p_actor: teacherId, p_accept: accept, p_reason: "" });
}
