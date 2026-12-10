"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined;

const uuid = z.string().uuid();

const cancelErrors: Record<string, string> = {
  not_found: "Demande introuvable.",
  not_cancellable: "Cette demande n'est plus active.",
  course_locked: "Le cours est déjà validé : contactez l'équipe pour un empêchement.",
};

export async function cancelRequestAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || (user.role !== "parent" && user.role !== "student")) return { error: "Session expirée." };
  const id = uuid.safeParse(form.get("request"));
  if (!id.success) return { error: "Demande introuvable." };
  const { data, error } = await createAdminClient().rpc("cancel_request", { p_request: id.data, p_actor: user.id });
  const res = data as { ok: boolean; error?: string } | null;
  if (error || !res?.ok) return { error: cancelErrors[res?.error ?? ""] ?? "Une erreur est survenue." };
  after(() => flushOutbox());
  revalidatePath(user.role === "parent" ? "/parent" : "/eleve", "layout");
  return { ok: true, message: "Demande retirée : les crédits réservés sont de nouveau disponibles." };
}

const reviewErrors: Record<string, string> = {
  not_found: "Cours introuvable.",
  too_early: "L'avis se donne après le cours.",
  invalid: "Note de 1 à 5, commentaire de 600 caractères maximum.",
  already_reviewed: "Un avis a déjà été laissé pour ce cours.",
};

export async function leaveReviewAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || (user.role !== "parent" && user.role !== "student")) return { error: "Session expirée." };
  const parsed = z
    .object({ request: uuid, rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(600) })
    .safeParse({ request: form.get("request"), rating: form.get("rating"), comment: form.get("comment") ?? "" });
  if (!parsed.success) return { error: "Choisissez une note de 1 à 5." };
  const { data, error } = await createAdminClient().rpc("leave_review", {
    p_request: parsed.data.request,
    p_actor: user.id,
    p_rating: parsed.data.rating,
    p_comment: parsed.data.comment,
  });
  const res = data as { ok: boolean; error?: string } | null;
  if (error || !res?.ok) return { error: reviewErrors[res?.error ?? ""] ?? "Une erreur est survenue." };
  revalidatePath(user.role === "parent" ? "/parent" : "/eleve", "layout");
  return { ok: true, message: "Merci, votre avis est publié sur la fiche du professeur." };
}
