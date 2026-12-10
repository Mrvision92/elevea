"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { refundPayment } from "@/lib/payments";
import { adminReturn, back, requireAdminAction, rpcError } from "@/components/admin/admin-server";

export async function adminRefundPayment(form: FormData) {
  const user = await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/paiements");
  const parsed = z
    .object({
      payment: z.string().uuid(),
      credits: z.coerce.number().int().min(1).max(100),
      reason: z.enum(["requested_by_customer", "duplicate", "service_issue", "other"]),
      key: z.string().uuid(),
    })
    .safeParse({ payment: form.get("payment"), credits: form.get("credits"), reason: form.get("reason"), key: form.get("key") });
  if (!parsed.success) back(path, { erreur: "invalid" });
  if (form.get("confirm") !== "on") back(path, { erreur: "confirm_required" });
  const d = parsed.data;
  const res = await refundPayment({
    paymentId: d.payment,
    credits: d.credits,
    reason: d.reason,
    actorId: user.id,
    // Clé générée à l'affichage du formulaire : un double envoi ne rembourse qu'une fois.
    idempotencyKey: `admin:${d.key}`,
  });
  after(() => flushOutbox());
  revalidatePath("/admin/paiements");
  if (!res.ok) back(path, { erreur: res.error ?? "error" });
  back(path, { ok: res.status === "pending" ? "rembourse_attente" : "rembourse" });
}

export async function adminAdjustCredits(form: FormData) {
  const user = await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/paiements");
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email().max(200),
      delta: z.coerce.number().int().min(-50).max(50).refine((v) => v !== 0),
      note: z.string().trim().min(3).max(300),
    })
    .safeParse({ email: form.get("email"), delta: form.get("delta"), note: form.get("note") });
  if (!parsed.success) back(path, { erreur: "invalid" });
  const d = parsed.data;
  const db = createAdminClient();
  const { data: guardian } = await db.from("profiles").select("id").eq("role", "parent").ilike("email", d.email).maybeSingle();
  if (!guardian) back(path, { erreur: "guardian_not_found" });
  const { data, error } = await db.rpc("admin_adjust_credits", { p_guardian: guardian.id, p_delta: d.delta, p_note: d.note, p_actor: user.id });
  const err = rpcError(data, error);
  if (err) back(path, { erreur: err });
  revalidatePath("/admin/paiements");
  back(path, { ok: "ajuste" });
}
