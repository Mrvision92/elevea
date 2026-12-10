"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { m } from "@/i18n";

export type RequestState = { error?: string } | undefined;

const uuid = /^[0-9a-f-]{36}$/;

export async function requestSlot(_prev: RequestState, form: FormData): Promise<RequestState> {
  const user = await getCurrentUser();
  if (!user || (user.role !== "parent" && user.role !== "student")) {
    return { error: "Connectez-vous avec un compte parent ou élève pour demander un créneau." };
  }
  const courseId = String(form.get("course") ?? "");
  const childId = String(form.get("child") ?? "");
  const subjectId = String(form.get("subject") ?? "");
  const note = String(form.get("note") ?? "").slice(0, 300);
  if (!uuid.test(courseId) || !uuid.test(childId) || (subjectId && !uuid.test(subjectId))) {
    return { error: "Choisissez l'élève et la matière." };
  }
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("request_course", {
    p_course: courseId,
    p_child: childId,
    p_subject: (subjectId || null) as string,
    p_actor: user.id,
    p_note: note,
  });
  if (error) return { error: m.common.error };
  const res = data as { ok: boolean; error?: string };
  if (!res.ok) return { error: m.requestErrors[res.error ?? ""] ?? m.common.error };
  after(() => flushOutbox());
  redirect(user.role === "student" ? "/eleve?demande=envoyee" : "/parent?demande=envoyee");
}
