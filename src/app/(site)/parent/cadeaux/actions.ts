"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { startGiftCardCheckout } from "@/lib/payments";
import { flushOutbox } from "@/lib/email";
import { TOO_MANY, clientIp, consume } from "@/lib/rate-limit";

export type GiftState = { ok?: boolean; error?: string; message?: string; values?: Record<string, string> } | undefined;

const HOUR = 3_600_000;

async function parent() {
  const user = await getCurrentUser();
  return user?.role === "parent" ? user : null;
}

/** Achat d'une carte cadeau : le prix vient de la base, seules les cartes proposées sont acceptées. */
export async function buyGiftCard(_: GiftState, form: FormData): Promise<GiftState> {
  const user = await parent();
  if (!user) return { error: "Connectez-vous avec un compte parent pour offrir une carte." };
  const parsed = z
    .object({
      credits: z.coerce.number().int().min(1).max(100),
      recipient: z.string().trim().max(60, "60 caractères maximum."),
      message: z.string().trim().max(300, "300 caractères maximum."),
    })
    .safeParse({ credits: form.get("credits"), recipient: form.get("recipient") ?? "", message: form.get("message") ?? "" });
  const values = { recipient: String(form.get("recipient") ?? ""), message: String(form.get("message") ?? "") };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Vérifiez le formulaire.", values };
  const res = await startGiftCardCheckout({ guardianId: user.id, email: user.email, ...parsed.data });
  if (!res.ok) return { error: res.error, values };
  redirect(res.url);
}

const redeemErrors: Record<string, string> = {
  unknown: "Ce code ne correspond à aucune carte cadeau. Vérifiez les 12 caractères.",
  already_used: "Cette carte cadeau a déjà été utilisée.",
  cancelled: "Cette carte cadeau a été annulée.",
  expired: "Cette carte cadeau a expiré.",
  forbidden: "Seul un compte parent peut utiliser une carte cadeau.",
};

/** Utilisation d'une carte : limitée en nombre d'essais (les codes ne se devinent pas). */
export async function redeemGiftCard(_: GiftState, form: FormData): Promise<GiftState> {
  const user = await parent();
  if (!user) return { error: "Connectez-vous avec un compte parent pour utiliser une carte cadeau." };
  const code = String(form.get("code") ?? "").slice(0, 40);
  if (!code.trim()) return { error: "Saisissez le code de la carte." };
  if (consume([{ key: `gift:user:${user.id}`, max: 8, windowMs: HOUR }, { key: `gift:ip:${await clientIp()}`, max: 20, windowMs: HOUR }])) {
    return { error: TOO_MANY, values: { code } };
  }
  const { data, error } = await createAdminClient().rpc("redeem_gift_card", { p_code: code, p_actor: user.id });
  const res = data as { ok: boolean; error?: string; credits?: number } | null;
  if (error || !res?.ok) return { error: redeemErrors[res?.error ?? ""] ?? "Une erreur est survenue. Réessayez.", values: { code } };
  after(() => flushOutbox());
  revalidatePath("/parent", "layout");
  revalidatePath("/cadeau");
  return { ok: true, message: `${res.credits} crédits ajoutés à votre solde, soit ${Math.floor((res.credits ?? 0) / 2)} cours de 2 h.` };
}

const referralErrors: Record<string, string> = {
  unknown: "Ce code de parrainage n'existe pas.",
  self: "Vous ne pouvez pas utiliser votre propre code.",
  already: "Un code de parrainage est déjà enregistré sur votre compte.",
  too_late: "Le code de parrainage s'ajoute avant le premier achat de crédits.",
  forbidden: "Seul un compte parent peut utiliser un code de parrainage.",
};

/** Code de parrainage oublié à l'inscription : accepté tant qu'aucun pack n'a été acheté. */
export async function applyReferral(_: GiftState, form: FormData): Promise<GiftState> {
  const user = await parent();
  if (!user) return { error: "Session expirée." };
  const code = String(form.get("code") ?? "").trim().toUpperCase().slice(0, 12);
  if (!/^[A-Z2-9]{6}$/.test(code)) return { error: "Un code de parrainage compte 6 caractères.", values: { code } };
  if (consume([{ key: `referral:user:${user.id}`, max: 10, windowMs: HOUR }])) return { error: TOO_MANY, values: { code } };
  const { data, error } = await createAdminClient().rpc("apply_referral_code", { p_code: code, p_actor: user.id });
  const res = data as { ok: boolean; error?: string } | null;
  if (error || !res?.ok) return { error: referralErrors[res?.error ?? ""] ?? "Une erreur est survenue. Réessayez.", values: { code } };
  revalidatePath("/parent", "layout");
  return { ok: true, message: "Code enregistré. Votre parrain sera remercié dès votre premier pack d'au moins 10 crédits." };
}
