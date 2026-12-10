"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { checkUpload, storageName } from "@/lib/uploads";
import type { Database } from "@/lib/database.types";

export type ProfState =
  | { ok?: boolean; message?: string; error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | undefined;

const uuid = /^[0-9a-f-]{36}$/;

const errors: Record<string, string> = {
  not_found: "Élément introuvable ou qui ne vous appartient pas.",
  already_decided: "Cette demande a déjà été traitée.",
  not_forming: "Ce cours n'accepte plus de décision (complet, validé ou annulé).",
  deadline_passed: "L'échéance de ce cours est passée.",
  full: "Le groupe compte déjà 4 élèves.",
  not_confirmed: "Le lien Teams se renseigne sur un cours validé qui n'est pas terminé.",
  invalid_url: "Collez le lien de la réunion Teams (https://teams.microsoft.com/…, teams.live.com ou teams.cloud.microsoft).",
  not_allowed: "Les présences se notent à partir de 30 minutes avant le début d'un cours validé.",
  too_early: "Le compte rendu se publie à partir du début du cours.",
  incomplete: "Complétez au moins « Ce qui est acquis » (10 caractères) pour publier.",
  not_cancellable: "Ce cours ne peut plus être annulé.",
  reason_required: "Indiquez le motif de l'annulation (5 caractères minimum).",
  has_requests: "Ce créneau a déjà des demandes : il ne peut plus être fermé ici.",
  not_reopenable: "Ce créneau ne peut plus être rouvert (échéance passée).",
  overlap: "Un autre cours occupe déjà cet horaire.",
  invalid: "Plages invalides.",
  invalid_window: "Chaque plage doit être comprise entre 07:00 et 22:00 et durer au moins 120 minutes.",
  overlapping_window: "Deux plages se chevauchent le même jour.",
  forbidden: "Action réservée au professeur.",
  not_submittable: "Votre candidature est déjà envoyée ou publiée.",
};
const err = (code?: string) => errors[code ?? ""] ?? "Une erreur est survenue. Réessayez.";

async function teacher() {
  const user = await getCurrentUser();
  return user && user.role === "teacher" ? user : null;
}

function done(message: string, notify = false): ProfState {
  revalidatePath("/prof", "layout");
  if (notify) after(() => flushOutbox());
  return { ok: true, message };
}

// --------------------------------------------------------------- Demandes
export async function decideRequest(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const id = String(form.get("request") ?? "");
  const accept = form.get("decision") === "accept";
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (!uuid.test(id)) return { error: errors.not_found };
  const { data, error } = await createAdminClient().rpc("decide_request", {
    p_request: id,
    p_actor: user.id,
    p_accept: accept,
    p_reason: reason || undefined,
  });
  const res = data as { ok: boolean; error?: string; validated?: boolean; accepted?: number } | null;
  if (error || !res?.ok) return { error: err(res?.error) };
  if (!accept) return done("Demande refusée : les crédits réservés sont rendus à la famille.", true);
  return done(
    res.validated
      ? "Cours validé : 4 élèves acceptés, les crédits sont débités et les familles prévenues. Ajoutez le lien Teams."
      : `Élève accepté (${res.accepted}/4).`,
    true,
  );
}

// --------------------------------------------------------------- Cours
export async function setTeamsUrl(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const course = String(form.get("course") ?? "");
  const url = String(form.get("teams_url") ?? "").trim();
  if (!uuid.test(course)) return { error: errors.not_found };
  if (!/^https:\/\/(teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft)\//.test(url) || url.length > 2000) {
    return { fieldErrors: { teams_url: errors.invalid_url }, values: { teams_url: url } };
  }
  const { data, error } = await createAdminClient().rpc("set_course_teams_url", { p_course: course, p_actor: user.id, p_url: url });
  const res = data as { ok: boolean; error?: string } | null;
  if (error || !res?.ok) return { error: err(res?.error), values: { teams_url: url } };
  return done("Lien Teams enregistré. Il apparaîtra aux élèves confirmés 15 minutes avant le début.", true);
}

export async function uploadMaterial(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const course = String(form.get("course") ?? "");
  const title = String(form.get("title") ?? "").trim().slice(0, 120);
  if (!uuid.test(course)) return { error: errors.not_found };
  const db = createAdminClient();
  const { data: c } = await db.from("courses").select("id, status").eq("id", course).eq("teacher_id", user.id).maybeSingle();
  if (!c || !["forming", "confirmed", "completed"].includes(c.status)) return { error: errors.not_found };
  const file = await checkUpload(form.get("file"), ["pdf"]);
  if (!file.ok) return { error: file.error, fieldErrors: { file: file.error }, values: { title } };
  const path = `${course}/${storageName("support", file.file.ext)}`;
  const up = await db.storage.from("supports").upload(path, file.file.bytes, { contentType: file.file.mime });
  if (up.error) return { error: "Le fichier n'a pas pu être enregistré.", values: { title } };
  const name = title || file.file.name.replace(/\.pdf$/i, "").slice(0, 120) || "Support de cours";
  const { error } = await db.from("materials").insert({ course_id: course, title: name, storage_path: path, size_bytes: file.file.size, uploaded_by: user.id });
  if (error) {
    await db.storage.from("supports").remove([path]);
    return { error: "Le support n'a pas pu être ajouté." };
  }
  return done(`« ${name} » ajouté : visible par les élèves du cours dans la salle de cours.`);
}

export async function deleteMaterial(form: FormData): Promise<void> {
  const user = await teacher();
  if (!user) return;
  const id = String(form.get("material") ?? "");
  if (!uuid.test(id)) return;
  const db = createAdminClient();
  const { data: mat } = await db.from("materials").select("id, storage_path, courses!inner(teacher_id)").eq("id", id).eq("courses.teacher_id", user.id).maybeSingle();
  if (!mat) return;
  await db.from("materials").delete().eq("id", mat.id);
  await db.storage.from("supports").remove([mat.storage_path]);
  revalidatePath("/prof", "layout");
}

export async function markAttendance(form: FormData): Promise<void> {
  const user = await teacher();
  if (!user) return;
  const course = String(form.get("course") ?? "");
  const child = String(form.get("child") ?? "");
  const status = String(form.get("status") ?? "");
  if (!uuid.test(course) || !uuid.test(child) || !["present", "absent", "excused", "expected"].includes(status)) return;
  await createAdminClient().rpc("mark_attendance", {
    p_course: course,
    p_child: child,
    p_actor: user.id,
    p_status: status as "present" | "absent" | "excused" | "expected",
  });
  revalidatePath("/prof", "layout");
}

export async function saveReport(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const course = String(form.get("course") ?? "");
  const child = String(form.get("child") ?? "");
  const publish = form.get("publish") === "1";
  const v = {
    topic: String(form.get("topic") ?? "").trim().slice(0, 200),
    acquired: String(form.get("acquired") ?? "").trim().slice(0, 1200),
    to_review: String(form.get("to_review") ?? "").trim().slice(0, 1200),
    homework: String(form.get("homework") ?? "").trim().slice(0, 600),
  };
  if (!uuid.test(course) || !uuid.test(child)) return { error: errors.not_found };
  const { data, error } = await createAdminClient().rpc("save_course_report", {
    p_course: course,
    p_child: child,
    p_actor: user.id,
    p_topic: v.topic,
    p_acquired: v.acquired,
    p_to_review: v.to_review,
    p_homework: v.homework,
    p_publish: publish,
  });
  const res = data as { ok: boolean; error?: string } | null;
  if (error || !res?.ok) return { error: err(res?.error), values: v };
  return { ...done(publish ? "Compte rendu publié : la famille est prévenue." : "Brouillon enregistré.", publish), values: v };
}

export async function cancelCourse(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const course = String(form.get("course") ?? "");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (!uuid.test(course)) return { error: errors.not_found };
  if (reason.length < 5) return { error: errors.reason_required, fieldErrors: { reason: errors.reason_required } };
  const { data, error } = await createAdminClient().rpc("cancel_course", { p_course: course, p_actor: user.id, p_reason: reason });
  const res = data as { ok: boolean; error?: string } | null;
  if (error || !res?.ok) return { error: err(res?.error), values: { reason } };
  return done("Cours annulé : les familles sont prévenues et leurs crédits rendus.", true);
}

// --------------------------------------------------------------- Disponibilités
const windowSchema = z
  .array(
    z.object({
      weekday: z.number().int().min(1).max(7),
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
    }),
  )
  .max(21);

export async function saveAvailability(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  let parsed: z.infer<typeof windowSchema>;
  try {
    parsed = windowSchema.parse(JSON.parse(String(form.get("windows") ?? "[]")));
  } catch {
    return { error: errors.invalid };
  }
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  for (const w of parsed) {
    if (w.start < "07:00" || w.end > "22:00" || toMin(w.end) - toMin(w.start) < 120) return { error: errors.invalid_window };
  }
  for (const a of parsed)
    for (const b of parsed)
      if (a !== b && a.weekday === b.weekday && a.start < b.end && b.start < a.end) return { error: errors.overlapping_window };

  const { data, error } = await createAdminClient().rpc("set_teacher_availability", { p_teacher: user.id, p_windows: parsed });
  const res = data as { ok: boolean; error?: string; created?: number } | null;
  if (error || !res?.ok) return { error: err(res?.error) };
  const { data: profile } = await createAdminClient().from("teacher_profiles").select("status").eq("user_id", user.id).single();
  if (profile?.status !== "approved") {
    return done("Disponibilités enregistrées. Vos créneaux seront publiés dès que votre fiche sera validée.");
  }
  return done(
    res.created
      ? `Disponibilités enregistrées : ${res.created} nouveau${res.created > 1 ? "x" : ""} créneau${res.created > 1 ? "x" : ""} publié${res.created > 1 ? "s" : ""}.`
      : "Disponibilités enregistrées.",
  );
}

export async function toggleSlot(form: FormData): Promise<void> {
  const user = await teacher();
  if (!user) return;
  const course = String(form.get("course") ?? "");
  if (!uuid.test(course)) return;
  await createAdminClient().rpc("set_slot_closed", { p_course: course, p_teacher: user.id, p_closed: form.get("closed") === "1" });
  revalidatePath("/prof", "layout");
}

// --------------------------------------------------------------- Fiche
const currentYear = new Date().getFullYear();
const profileSchema = z.object({
  display_name: z.string().trim().min(2, "2 caractères minimum.").max(60),
  headline: z.string().trim().min(10, "10 caractères minimum.").max(140, "140 caractères maximum."),
  bio: z.string().trim().max(900, "900 caractères maximum."),
  approach: z.string().trim().max(900, "900 caractères maximum."),
  city: z.string().trim().max(60),
  region_id: z.string().regex(uuid).or(z.literal("")),
  experience_years: z.coerce.number().int().min(0, "Valeur invalide.").max(60, "Valeur invalide."),
  experience: z.string().trim().max(1500, "1500 caractères maximum."),
});
const certificationSchema = z.object({
  certification_title: z.string().trim().max(160),
  certification_issuer: z.string().trim().max(160),
  certification_year: z.union([z.literal(""), z.coerce.number().int().min(1960, "Année invalide.").max(currentYear, "Année invalide.")]),
});

export async function saveProfile(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const values: Record<string, string> = {
    ...raw,
    subject_ids: form.getAll("subject_ids").map(String).join(","),
    level_ids: form.getAll("level_ids").map(String).join(","),
  };
  const parsed = profileSchema.safeParse(raw);
  const fieldErrors: Record<string, string> = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));

  const db = createAdminClient();
  const { data: current } = await db.from("teacher_profiles").select("status").eq("user_id", user.id).single();
  const certEditable = current?.status === "draft" || current?.status === "changes_requested";
  const cert = certEditable ? certificationSchema.safeParse(raw) : null;
  if (cert && !cert.success) for (const i of cert.error.issues) fieldErrors[String(i.path[0])] = i.message;

  const ref = await db.from("subjects").select("id").eq("is_open", true);
  const levelsRef = await db.from("levels").select("id");
  const subjectSet = new Set((ref.data ?? []).map((r) => r.id));
  const levelSet = new Set((levelsRef.data ?? []).map((r) => r.id));
  const subjectIds = [...new Set(form.getAll("subject_ids").map(String))].filter((id) => subjectSet.has(id));
  const levelIds = [...new Set(form.getAll("level_ids").map(String))].filter((id) => levelSet.has(id));

  if (!parsed.success || Object.keys(fieldErrors).length) {
    return { error: "Certains champs sont à corriger.", fieldErrors, values };
  }
  const d = parsed.data;
  const update: Database["public"]["Tables"]["teacher_profiles"]["Update"] = {
    display_name: d.display_name,
    headline: d.headline,
    bio: d.bio,
    approach: d.approach,
    city: d.city || null,
    region_id: d.region_id || null,
    experience_years: d.experience_years,
    experience: d.experience,
    subject_ids: subjectIds,
    level_ids: levelIds,
  };
  if (cert?.success) {
    update.certification_title = cert.data.certification_title;
    update.certification_issuer = cert.data.certification_issuer;
    update.certification_year = cert.data.certification_year === "" ? null : cert.data.certification_year;
  }
  const { error } = await db.from("teacher_profiles").update(update).eq("user_id", user.id);
  if (error) return { error: "L'enregistrement a échoué. Réessayez.", values };
  return { ...done("Fiche enregistrée."), values };
}

export async function uploadPortrait(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const alt = String(form.get("portrait_alt") ?? "").trim().slice(0, 160);
  const db = createAdminClient();
  const { data: current } = await db.from("teacher_profiles").select("portrait_path").eq("user_id", user.id).single();
  if (form.get("remove") === "1") {
    if (current?.portrait_path) await db.storage.from("portraits").remove([current.portrait_path]);
    await db.from("teacher_profiles").update({ portrait_path: null, portrait_alt: null }).eq("user_id", user.id);
    return done("Photo retirée : votre monogramme s'affiche à la place.");
  }
  const file = await checkUpload(form.get("portrait"), ["jpeg", "png", "webp"], 5 * 1024 * 1024);
  if (!file.ok) return { error: file.error, values: { portrait_alt: alt } };
  if (alt.length < 5) return { error: "Décrivez la photo en quelques mots (texte alternatif).", values: { portrait_alt: alt } };
  const path = `${user.id}/${storageName("portrait", file.file.ext)}`;
  const up = await db.storage.from("portraits").upload(path, file.file.bytes, { contentType: file.file.mime });
  if (up.error) return { error: "La photo n'a pas pu être enregistrée." };
  await db.from("teacher_profiles").update({ portrait_path: path, portrait_alt: alt }).eq("user_id", user.id);
  if (current?.portrait_path) await db.storage.from("portraits").remove([current.portrait_path]);
  return done("Photo enregistrée.");
}

const docKinds = ["certification", "diplome", "experience", "identite", "autre"] as const;

export async function addDocument(_: ProfState, form: FormData): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const kind = String(form.get("kind") ?? "");
  const label = String(form.get("label") ?? "").trim().slice(0, 160);
  const validUntil = String(form.get("valid_until") ?? "").trim();
  const values = { kind, label, valid_until: validUntil };
  if (!docKinds.includes(kind as (typeof docKinds)[number])) return { error: "Choisissez le type de pièce.", values };
  if (label.length < 3) return { error: "Donnez un intitulé à la pièce.", fieldErrors: { label: "Intitulé requis." }, values };
  if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return { error: "Date invalide.", values };
  if (validUntil && validUntil < new Date().toISOString().slice(0, 10)) {
    return { error: "Cette pièce n'est plus valable.", fieldErrors: { valid_until: "Date dépassée." }, values };
  }
  const file = await checkUpload(form.get("file"), ["pdf", "jpeg", "png"]);
  if (!file.ok) return { error: file.error, fieldErrors: { file: file.error }, values };
  const db = createAdminClient();
  const path = `${user.id}/${storageName(kind, file.file.ext)}`;
  const up = await db.storage.from("justificatifs").upload(path, file.file.bytes, { contentType: file.file.mime });
  if (up.error) return { error: "Le fichier n'a pas pu être enregistré.", values };
  const { error } = await db.from("teacher_documents").insert({
    teacher_id: user.id,
    kind,
    label,
    storage_path: path,
    mime: file.file.mime,
    size_bytes: file.file.size,
    valid_until: validUntil || null,
  });
  if (error) {
    await db.storage.from("justificatifs").remove([path]);
    return { error: "La pièce n'a pas pu être ajoutée.", values };
  }
  return done("Pièce ajoutée : l'équipe la vérifiera.");
}

export async function submitApplication(): Promise<ProfState> {
  const user = await teacher();
  if (!user) return { error: errors.forbidden };
  const { data, error } = await createAdminClient().rpc("submit_teacher_application", { p_teacher: user.id });
  const res = data as { ok: boolean; error?: string; missing?: string[] } | null;
  if (error || !res) return { error: err() };
  if (!res.ok) {
    if (res.error === "incomplete") return { error: "Il manque encore des éléments (liste ci-dessus)." };
    return { error: err(res.error) };
  }
  return done("Candidature envoyée : l'équipe vérifie votre certification et votre expérience. Vous serez prévenu par e-mail.", true);
}
