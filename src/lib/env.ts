import "server-only";

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const siteUrl = (read("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, "");

const isLocalSite = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|[^/]+\.localhost|[^/]+\.test)(:\d+)?$/.test(siteUrl);

/**
 * Aperçu temporaire (npm run apercu) : un tunnel Cloudflare rapide expose la
 * machine de développement sous une adresse aléatoire *.trycloudflare.com, qui
 * disparaît à l'arrêt du tunnel. Ce n'est jamais une instance de production.
 */
const isTemporaryPreview = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(siteUrl);

/**
 * Instance de démonstration publique (décision du propriétaire, 11/12/2026) :
 * une adresse séparée du vrai site, non indexée, avec le bandeau « Données
 * fictives ». Les deux variables doivent être posées ; jamais sur le vrai site.
 */
export const publicDemoInstance = read("DEMO_PUBLIC_INSTANCE") === "true";

/**
 * Le mode démo n'est jamais actif sur une instance publique de production,
 * même si la variable est positionnée par erreur : il faut une adresse locale,
 * un aperçu temporaire ou l'instance de démonstration déclarée.
 */
export const demoMode =
  read("DEMO_MODE") === "true" && (process.env.NODE_ENV !== "production" || isLocalSite || isTemporaryPreview || publicDemoInstance);

/** Base Supabase sur cette machine (Mailpit, Studio…). */
export const localSupabase = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(read("NEXT_PUBLIC_SUPABASE_URL") ?? "");

export const stripeConfigured = Boolean(read("STRIPE_SECRET_KEY"));
export const smtpConfigured = Boolean(read("SMTP_HOST"));

export const env = {
  supabaseUrl: read("NEXT_PUBLIC_SUPABASE_URL") ?? "",
  supabasePublishableKey: read("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ?? "",
  supabaseSecretKey: read("SUPABASE_SECRET_KEY") ?? "",
  stripeSecretKey: read("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: read("STRIPE_WEBHOOK_SECRET"),
  stripePaymentMethodTypes: read("STRIPE_PAYMENT_METHOD_TYPES")?.split(",").map((s) => s.trim()),
  smtpHost: read("SMTP_HOST"),
  smtpPort: Number(read("SMTP_PORT") ?? 587),
  smtpUser: read("SMTP_USER"),
  smtpPass: read("SMTP_PASS"),
  emailFrom: read("EMAIL_FROM") ?? "Elevea <bonjour@elevea.test>",
  cronSecret: read("CRON_SECRET"),
};

export type ProviderStatus = {
  demoMode: boolean;
  payments: "stripe" | "demo";
  email: "smtp" | "none";
};

export const providers: ProviderStatus = {
  demoMode,
  payments: stripeConfigured ? "stripe" : "demo",
  email: smtpConfigured ? "smtp" : "none",
};
