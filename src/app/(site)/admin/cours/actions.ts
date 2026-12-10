"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { adminReturn, back, requireAdminAction, rpcError } from "@/components/admin/admin-server";

export async function adminCancelCourse(form: FormData) {
  const user = await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/cours");
  const parsed = z
    .object({ course: z.string().uuid(), reason: z.string().trim().max(300) })
    .safeParse({ course: form.get("course"), reason: form.get("reason") ?? "" });
  if (!parsed.success) back(path, { erreur: "invalid" });
  if (form.get("confirm") !== "on") back(path, { erreur: "confirm_required" });
  const db = createAdminClient();
  const { data: c } = await db.from("courses").select("status").eq("id", parsed.data.course).maybeSingle();
  const { data, error } = await db.rpc("cancel_course", { p_course: parsed.data.course, p_actor: user.id, p_reason: parsed.data.reason });
  const err = rpcError(data, error);
  if (err) back(path, { erreur: err });
  after(() => flushOutbox());
  revalidatePath("/admin/cours");
  revalidatePath("/professeurs", "layout");
  back(path, { ok: c?.status === "open" ? "creneau_ferme" : "cours_annule" });
}

export async function adminRefundRequestCredit(form: FormData) {
  const user = await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/cours");
  const parsed = z
    .object({ request: z.string().uuid(), reason: z.string().trim().min(5).max(300) })
    .safeParse({ request: form.get("request"), reason: form.get("reason") ?? "" });
  if (!parsed.success) back(path, { erreur: "reason_required" });
  const { data, error } = await createAdminClient().rpc("refund_request_credit", {
    p_request: parsed.data.request,
    p_actor: user.id,
    p_reason: parsed.data.reason,
  });
  const err = rpcError(data, error);
  if (err) back(path, { erreur: err });
  after(() => flushOutbox());
  revalidatePath("/admin/cours");
  back(path, { ok: "credit_rendu" });
}
