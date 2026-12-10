/**
 * Appelle la tâche planifiée une fois (échéances, cours terminés, courriels).
 * Usage : npm run cron   (le serveur doit tourner)
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET manquant dans .env.local");
  process.exit(1);
}
async function main() {
  const res = await fetch(`${site}/api/cron`, { headers: { authorization: `Bearer ${secret}` } });
  console.log(res.status, await res.text());
}

void main();
