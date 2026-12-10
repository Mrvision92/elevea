import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { env, siteUrl } from "@/lib/env";
import { brand } from "@/config/brand";

let transport: Transporter | null = null;
function getTransport() {
  if (!env.smtpHost) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
    });
  }
  return transport;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderEmail(subject: string, body: string, linkPath: string | null, linkLabel: string | null) {
  const url = linkPath ? `${siteUrl}${linkPath}` : null;
  const paragraphs = body
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#3a3f47">${esc(p)}</p>`)
    .join("");
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f5f6f8;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f6f8;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;padding:32px">
<tr><td style="padding-bottom:24px"><img src="${siteUrl}${brand.logo.color}" width="112" height="35" alt="${esc(brand.name)}" style="display:block;border:0;height:35px;width:112px"></td></tr>
<tr><td><h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;color:#130F18">${esc(subject)}</h1>${paragraphs}
${url ? `<p style="margin:24px 0 0"><a href="${esc(url)}" style="display:inline-block;background:#6D2CDF;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px">${esc(linkLabel ?? "Ouvrir mon espace")}</a></p>` : ""}
</td></tr></table>
<p style="max-width:560px;font-size:12px;color:#8a9099;margin:16px auto 0">${esc(brand.name)} · Vous recevez ce message parce qu'un compte est associé à cette adresse.</p>
</td></tr></table></body></html>`;
  const text = `${subject}\n\n${body}${url ? `\n\n${linkLabel ?? "Ouvrir mon espace"} : ${url}` : ""}\n\n— ${brand.name}`;
  return { html, text };
}

/**
 * Envoie les courriels en attente. Chaque message est d'abord « réservé »
 * (pending → sending) pour qu'un envoi concurrent ne le reprenne pas.
 * Sans serveur SMTP configuré, les messages restent en attente.
 */
export async function flushOutbox(limit = 25): Promise<{ sent: number; failed: number; skipped: boolean }> {
  const t = getTransport();
  if (!t) return { sent: 0, failed: 0, skipped: true };
  const db = createAdminClient();
  await db
    .from("email_outbox")
    .update({ status: "pending" })
    .eq("status", "sending")
    .lt("created_at", new Date(Date.now() - 10 * 60_000).toISOString());
  const { data: rows } = await db
    .from("email_outbox")
    .select("id, to_email, subject, body_text, link_path, link_label, attempts")
    .eq("status", "pending")
    .order("created_at")
    .limit(limit);
  let sent = 0;
  let failed = 0;
  for (const row of rows ?? []) {
    const { data: claimed } = await db
      .from("email_outbox")
      .update({ status: "sending", attempts: row.attempts + 1 })
      .eq("id", row.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (!claimed) continue;
    try {
      const { html, text } = renderEmail(row.subject, row.body_text, row.link_path, row.link_label);
      await t.sendMail({ from: env.emailFrom, to: row.to_email, subject: row.subject, text, html });
      await db.from("email_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).eq("id", row.id);
      sent++;
    } catch (e) {
      const giveUp = row.attempts + 1 >= 5;
      await db
        .from("email_outbox")
        .update({ status: giveUp ? "failed" : "pending", last_error: String((e as Error).message ?? e).slice(0, 300) })
        .eq("id", row.id);
      failed++;
    }
  }
  return { sent, failed, skipped: false };
}
