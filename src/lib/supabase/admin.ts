import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

let cached: ReturnType<typeof createClient<Database>> | null = null;

/**
 * Client serveur privilégié (clé secrète). À n'utiliser qu'après avoir vérifié
 * l'identité et les droits de l'appelant. Ne jamais l'importer côté client.
 */
export function createAdminClient() {
  if (!cached) {
    cached = createClient<Database>(env.supabaseUrl, env.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
