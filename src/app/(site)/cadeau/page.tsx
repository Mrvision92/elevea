import Link from "next/link";
import { nowMs } from "@/lib/clock";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { creditsPerCourse } from "@/lib/pricing";
import { clientIp, consume } from "@/lib/rate-limit";
import { AuthShell } from "@/components/auth/AuthShell";
import { GiftCard } from "@/components/pricing/GiftCard";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { RedeemForm } from "../parent/cadeaux/GiftForms";

/** Le code est un secret : la page n'est jamais indexée. */
export const metadata: Metadata = { title: "Utiliser une carte cadeau", robots: { index: false, follow: false } };

/** Même normalisation que la base : majuscules, sans espaces, tirets remis. */
function normalize(raw: string): string {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 12 ? `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}` : c;
}

export default async function RedeemPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const code = sp.code ? normalize(sp.code.slice(0, 40)) : "";
  const valid = /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code);
  const user = await getCurrentUser();
  const db = createAdminClient();

  // Aperçu de la carte (crédits, prénom, mot) pour qui a le code ; essais limités par adresse IP.
  let card: { credits: number; recipient: string | null; message: string | null; from: string; usable: boolean; state: string } | null = null;
  let limited = false;
  if (valid) {
    limited = consume([{ key: `gift-view:ip:${await clientIp()}`, max: 30, windowMs: 3_600_000 }]);
    if (!limited) {
      const { data } = await db
        .from("gift_cards")
        .select("credits, recipient_name, message, status, expires_at, profiles!gift_cards_purchaser_id_fkey(first_name, last_name)")
        .eq("code", code)
        .neq("status", "pending")
        .maybeSingle();
      if (data) {
        const expired = data.status === "active" && data.expires_at !== null && Date.parse(data.expires_at) <= nowMs();
        const p = data.profiles;
        card = {
          credits: data.credits,
          recipient: data.recipient_name,
          message: data.message,
          from: p ? `${p.first_name}${p.last_name ? ` ${p.last_name.charAt(0)}.` : ""}` : "",
          usable: data.status === "active" && !expired,
          state: expired ? "expired" : data.status,
        };
      }
    }
  }
  const { data: settings } = await db.from("app_settings").select("course_minutes").single();
  const perCourse = creditsPerCourse(settings?.course_minutes ?? 120);
  const back = `/cadeau${valid ? `?code=${code}` : ""}`;

  return (
    <AuthShell
      title={card?.usable ? (card.recipient ? `${card.recipient}, une carte cadeau pour toi` : "Vous avez reçu une carte cadeau") : "Utiliser une carte cadeau"}
      lead={
        card?.usable
          ? `${card.from ? `${card.from} vous offre` : "Voici"} ${card.credits} crédits Elevea : ${Math.floor(card.credits / perCourse)} cours de ${perCourse} h en petit groupe de quatre, avec un professeur certifié.`
          : "Saisissez le code à 12 caractères écrit sur la carte. Les crédits s'ajoutent au solde de votre compte parent."
      }
      aside={
        <div className="grid gap-5">
          <GiftCard credits={card?.credits ?? 12} perCourse={perCourse} recipient={card?.recipient} code={card?.usable ? code : undefined} />
          {card?.usable && card.message ? <p className="text-ink-2 italic">« {card.message} »</p> : null}
        </div>
      }
    >
      <div className="grid gap-5">
        {limited ? <Notice tone="warning">Trop d&apos;essais depuis cette connexion. Réessayez dans une heure.</Notice> : null}
        {valid && !limited && !card ? <Notice tone="danger">Ce code ne correspond à aucune carte cadeau. Vérifiez les 12 caractères.</Notice> : null}
        {card && !card.usable ? (
          <Notice tone="warning">
            {card.state === "redeemed" ? "Cette carte cadeau a déjà été utilisée." : card.state === "cancelled" ? "Cette carte cadeau a été annulée." : "Cette carte cadeau a expiré."}
          </Notice>
        ) : null}

        {user?.role === "parent" ? (
          <RedeemForm initialCode={valid ? code : undefined} />
        ) : user ? (
          <Notice tone="info">Une carte cadeau s&apos;ajoute depuis un compte parent : c&apos;est lui qui gère le solde de la famille.</Notice>
        ) : (
          <>
            {!card?.usable ? (
              <form action="/cadeau" className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="grid flex-1 gap-1.5 text-sm font-semibold text-ink">
                  Code de la carte
                  <input
                    name="code"
                    required
                    maxLength={20}
                    defaultValue={valid ? code : sp.code}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="XXXX-XXXX-XXXX"
                    className="h-12 rounded-2xl bg-white px-4 font-mono text-base font-normal tracking-[0.12em] uppercase ring-1 ring-black/10 focus:ring-2 focus:ring-brand focus:outline-none"
                  />
                </label>
                <button type="submit" className={buttonClass("secondary", "md", "h-12")}>Vérifier</button>
              </form>
            ) : null}
            <div className="grid gap-3 rounded-[22px] bg-canvas p-5">
              <p className="text-sm text-ink-2">Pour ajouter les crédits, il faut un compte parent Elevea (gratuit, sans abonnement).</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href={`/inscription?next=${encodeURIComponent(back)}`} className={buttonClass("primary", "md")}>Créer mon compte</Link>
                <Link href={`/connexion?next=${encodeURIComponent(back)}`} className={buttonClass("secondary", "md")}>J&apos;ai déjà un compte</Link>
              </div>
            </div>
          </>
        )}
        <p className="text-sm text-muted">
          Envie d&apos;en offrir une ? <Link href="/carte-cadeau" className="font-semibold text-brand hover:underline">Les cartes cadeaux</Link>
        </p>
      </div>
    </AuthShell>
  );
}
