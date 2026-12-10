"use server";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";

export type IncidentState = { ok?: boolean; error?: string } | undefined;

export async function reportIncident(_: IncidentState, form: FormData): Promise<IncidentState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Session expirée." };
  const parsed = z
    .object({
      course: z.string().uuid(),
      kind: z.enum(["technique", "comportement", "absence_prof", "autre"]),
      message: z.string().trim().min(5, "Décrivez le problème en quelques mots.").max(1000),
    })
    .safeParse({ course: form.get("course"), kind: form.get("kind"), message: form.get("message") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Message requis." };
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_course_join", { p_course: parsed.data.course });
  if (!(data as { allowed?: boolean } | null)?.allowed) return { error: "Accès refusé." };
  const admin = createAdminClient();
  const { count } = await admin
    .from("incidents")
    .select("id", { count: "exact", head: true })
    .eq("reporter_id", user.id)
    .gte("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 5) return { error: "Trop de signalements en une heure. L'équipe a bien reçu les précédents." };
  const { data: inc, error } = await admin
    .from("incidents")
    .insert({ course_id: parsed.data.course, reporter_id: user.id, kind: parsed.data.kind, message: parsed.data.message })
    .select("id")
    .single();
  if (error || !inc) return { error: "Envoi impossible. Réessayez." };
  await admin.rpc("_notify_admins", {
    p_kind: "incident",
    p_title: "Signalement pendant un cours",
    p_body: `${parsed.data.kind} : ${parsed.data.message.slice(0, 180)}`,
    p_link: "/admin/suivi",
    p_dedupe: `incident:${inc.id}`,
  });
  after(() => flushOutbox());
  return { ok: true };
}
