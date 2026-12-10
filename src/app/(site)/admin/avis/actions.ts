"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminReturn, back, requireAdminAction } from "@/components/admin/admin-server";

export async function setReviewVisibility(form: FormData) {
  const user = await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/avis");
  const parsed = z
    .object({ review: z.string().uuid(), visible: z.enum(["true", "false"]), note: z.string().trim().max(300) })
    .safeParse({ review: form.get("review"), visible: form.get("visible"), note: form.get("note") ?? "" });
  if (!parsed.success) back(path, { erreur: "invalid" });
  const visible = parsed.data.visible === "true";
  const db = createAdminClient();
  const { data, error } = await db
    .from("reviews")
    .update({ is_visible: visible, moderated_by: user.id, moderated_at: new Date().toISOString() })
    .eq("id", parsed.data.review)
    .select("teacher_id")
    .maybeSingle();
  if (error) back(path, { erreur: "technique" });
  if (!data) back(path, { erreur: "not_found" });
  await db.from("audit_log").insert({
    actor_id: user.id,
    action: visible ? "review.show" : "review.hide",
    entity: "review",
    entity_id: parsed.data.review,
    data: { note: parsed.data.note || null },
  });
  revalidatePath("/admin/avis");
  revalidatePath("/professeurs", "layout");
  back(path, { ok: visible ? "avis_visible" : "avis_masque" });
}
