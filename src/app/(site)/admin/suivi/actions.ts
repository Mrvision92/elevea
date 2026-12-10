"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { back, requireAdminAction } from "@/components/admin/admin-server";

export async function updateIncident(form: FormData) {
  const user = await requireAdminAction();
  const parsed = z
    .object({ incident: z.string().uuid(), status: z.enum(["open", "resolved"]), note: z.string().trim().max(1000) })
    .safeParse({ incident: form.get("incident"), status: form.get("status"), note: form.get("note") ?? "" });
  if (!parsed.success) back("/admin/suivi", { erreur: "invalid" });
  const d = parsed.data;
  const resolved = d.status === "resolved";
  const db = createAdminClient();
  const { error } = await db
    .from("incidents")
    .update({
      status: d.status,
      resolution_note: d.note || null,
      resolved_by: resolved ? user.id : null,
      resolved_at: resolved ? new Date().toISOString() : null,
    })
    .eq("id", d.incident);
  if (error) back("/admin/suivi", { erreur: "technique" });
  await db.from("audit_log").insert({ actor_id: user.id, action: `incident.${d.status}`, entity: "incident", entity_id: d.incident, data: { note: d.note || null } });
  revalidatePath("/admin/suivi");
  back("/admin/suivi", { ok: resolved ? "incident_resolu" : "incident_rouvert" });
}

export async function updateOrientation(form: FormData) {
  const user = await requireAdminAction();
  const parsed = z
    .object({ request: z.string().uuid(), status: z.enum(["new", "in_progress", "closed"]), note: z.string().trim().max(1000) })
    .safeParse({ request: form.get("request"), status: form.get("status"), note: form.get("note") ?? "" });
  if (!parsed.success) back("/admin/suivi", { erreur: "invalid" });
  const d = parsed.data;
  const db = createAdminClient();
  const { error } = await db
    .from("orientation_requests")
    .update({ status: d.status, note: d.note || null, handled_by: d.status === "new" ? null : user.id })
    .eq("id", d.request);
  if (error) back("/admin/suivi", { erreur: "technique" });
  await db.from("audit_log").insert({ actor_id: user.id, action: `orientation.${d.status}`, entity: "orientation_request", entity_id: d.request, data: {} });
  revalidatePath("/admin/suivi");
  back("/admin/suivi", { ok: "orientation" });
}
