import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { flushOutbox } from "@/lib/email";

function authorized(request: NextRequest) {
  if (!env.cronSecret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.cronSecret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Tâche planifiée (toutes les 5 minutes) : échéances des groupes, créneaux
 * à venir, cours terminés, puis envoi des courriels en attente.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await createAdminClient().rpc("run_maintenance");
  const mail = await flushOutbox(100);
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: true, maintenance: data, mail });
}
