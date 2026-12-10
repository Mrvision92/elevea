/**
 * Relance le cours « en direct » des données de démo : il recommence maintenant,
 * sans réinitialiser le reste de la base (comptes, demandes, crédits).
 * Usage : npm run demo:live
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

config({ path: ".env.local" });

if (process.env.DEMO_MODE !== "true") {
  console.error("Refus : DEMO_MODE doit valoir true.");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SECRET_KEY ?? "";
if (!url || !key) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY manquant dans .env.local",
  );
  process.exit(1);
}
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error(
    `Refus : ce script ne s'exécute que sur un Supabase local (reçu : ${url}).`,
  );
  process.exit(1);
}
const db = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const MIN = 60_000;

async function main() {
  const { data: material, error } = await db
    .from("materials")
    .select("course_id")
    .like("storage_path", "%/fiche-calcul-litteral.pdf")
    .maybeSingle();
  if (error || !material) {
    console.error(
      "Cours de démo introuvable : lancez d'abord npm run db:reset.",
    );
    process.exit(1);
  }

  const start = Date.now() - 5 * MIN;
  const end = start + 120 * MIN;
  const iso = (t: number) => new Date(t).toISOString();
  const course = material.course_id;

  const moved = await db
    .from("courses")
    .update({
      starts_at: iso(start),
      ends_at: iso(end),
      deadline_at: iso(start - 24 * 60 * MIN),
      status: "confirmed",
      completed_at: null,
    })
    .eq("id", course);
  if (moved.error) {
    console.error("Impossible de déplacer le cours :", moved.error.message);
    process.exit(1);
  }
  const reqs = await db
    .from("course_requests")
    .update({ starts_at: iso(start), ends_at: iso(end) })
    .eq("course_id", course)
    .eq("status", "accepted");
  if (reqs.error) {
    console.error("Impossible de déplacer les demandes :", reqs.error.message);
    process.exit(1);
  }
  const site = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  console.log(
    `Cours en direct jusqu'à ${new Date(end).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" })} : ${site}/classe/${course}`,
  );
}

void main();
