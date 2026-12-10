import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

let cached: ReturnType<typeof createClient<Database>> | null = null;

/** Client anonyme : ne lit que les vues publiques. */
export function createPublicClient() {
  if (!cached) {
    cached = createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
