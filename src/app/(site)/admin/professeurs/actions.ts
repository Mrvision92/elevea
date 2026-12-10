"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { back, requireAdminAction, rpcError } from "@/components/admin/admin-server";

const uuid = z.string().uuid();

export async function reviewDocument(form: FormData) {
  const user = await requireAdminAction();
  const parsed = z
    .object({
      document: uuid,
      teacher: uuid,
      status: z.enum(["verified", "rejected", "pending"]),
      valid_until: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
      note: z.string().trim().max(300),
    })
    .safeParse({
      document: form.get("document"),
      teacher: form.get("teacher"),
      status: form.get("status"),
      valid_until: form.get("valid_until") ?? "",
      note: form.get("note") ?? "",
    });
  const path = `/admin/professeurs/${String(form.get("teacher") ?? "")}`;
  if (!parsed.success) back(path, { erreur: "invalid" });
  const d = parsed.data;
  const { data, error } = await createAdminClient().rpc("verify_teacher_document", {
    p_document: d.document,
    p_actor: user.id,
    p_status: d.status,
    p_valid_until: (d.valid_until || null) as string,
    p_note: d.note,
  });
  const err = rpcError(data, error);
  revalidatePath(path);
  if (err) back(path, { erreur: err });
  back(path, { ok: d.status === "verified" ? "doc_verifie" : d.status === "rejected" ? "doc_refuse" : "doc_attente" });
}

export async function decideTeacher(form: FormData) {
  const user = await requireAdminAction();
  const parsed = z
    .object({ teacher: uuid, decision: z.enum(["approve", "reinstate", "changes", "suspend"]), note: z.string().trim().max(600) })
    .safeParse({ teacher: form.get("teacher"), decision: form.get("decision"), note: form.get("note") ?? "" });
  const path = `/admin/professeurs/${String(form.get("teacher") ?? "")}`;
  if (!parsed.success) back(path, { erreur: "invalid" });
  const d = parsed.data;
  if (d.decision === "suspend" && form.get("confirm") !== "on") back(path, { erreur: "confirm_required" });
  const { data, error } = await createAdminClient().rpc("review_teacher", {
    p_teacher: d.teacher,
    p_actor: user.id,
    p_decision: d.decision,
    p_note: d.note,
  });
  const err = rpcError(data, error);
  if (err) back(path, { erreur: err });
  after(() => flushOutbox());
  revalidatePath("/admin/professeurs");
  revalidatePath("/professeurs");
  revalidatePath(path);
  back(path, { ok: d.decision });
}
