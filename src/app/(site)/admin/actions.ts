"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";
import { back, requireAdminAction } from "@/components/admin/admin-server";

export async function runMaintenance() {
  await requireAdminAction();
  const { data, error } = await createAdminClient().rpc("run_maintenance");
  if (error) back("/admin", { erreur: "technique" });
  after(() => flushOutbox());
  revalidatePath("/", "layout");
  const r = (data ?? {}) as { cancelled?: number; removed?: number; completed?: number; synced?: boolean };
  back("/admin", {
    ok: "maintenance",
    m: [r.cancelled ?? 0, r.removed ?? 0, r.completed ?? 0, r.synced ? 1 : 0].join("-"),
  });
}
