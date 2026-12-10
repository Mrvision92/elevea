/**
 * En local (mode démo, hors production), la tâche planifiée /api/cron est
 * appelée chaque minute : échéances des groupes, cours terminés, envoi des
 * courriels. En production, un planificateur externe appelle /api/cron.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV === "production" || process.env.DEMO_MODE !== "true") return;
  const secret = process.env.CRON_SECRET;
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  if (!secret) return;
  const g = globalThis as unknown as { __studioCron?: ReturnType<typeof setInterval> };
  if (g.__studioCron) return;
  g.__studioCron = setInterval(() => {
    fetch(`${site}/api/cron`, { headers: { authorization: `Bearer ${secret}` } }).catch(() => {});
  }, 60_000);
}
