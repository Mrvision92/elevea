"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { adminReturn, back, requireAdminAction } from "@/components/admin/admin-server";

export async function sendPendingEmails(form: FormData) {
  const user = await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/emails");
  const res = await flushOutbox(100);
  await createAdminClient()
    .from("audit_log")
    .insert({ actor_id: user.id, action: "email.flush", entity: "email_outbox", data: res });
  revalidatePath("/admin/emails");
  back(path, { ok: "emails", envoyes: String(res.sent), echecs: String(res.failed), smtp: res.skipped ? "0" : "1" });
}

export async function retryEmail(form: FormData) {
  await requireAdminAction();
  const path = adminReturn(form.get("return"), "/admin/emails");
  const parsed = z.string().uuid().safeParse(form.get("email"));
  if (!parsed.success) back(path, { erreur: "invalid" });
  const { error } = await createAdminClient()
    .from("email_outbox")
    .update({ status: "pending", attempts: 0, last_error: null })
    .eq("id", parsed.data)
    .eq("status", "failed");
  if (error) back(path, { erreur: "technique" });
  revalidatePath("/admin/emails");
  back(path, { ok: "emails_relance" });
}
