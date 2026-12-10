"use server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { startCreditCheckout } from "@/lib/payments";
import { safeNext } from "@/lib/safe-next";

export type BuyState = { error?: string } | undefined;

export async function buyCredits(_: BuyState, form: FormData): Promise<BuyState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "parent") return { error: "Seul le compte parent peut acheter des crédits." };
  const credits = Number(form.get("credits"));
  const returnTo = safeNext(form.get("next"), "");
  const res = await startCreditCheckout({ guardianId: user.id, email: user.email, credits, returnTo: returnTo || undefined });
  if (!res.ok) return { error: res.error };
  redirect(res.url);
}
