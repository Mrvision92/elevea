import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { demoMode, localSupabase, providers } from "@/lib/env";
import { DEMO_ACCOUNTS, DEMO_GIFT_CODE, DEMO_INVITATION_TOKEN, DEMO_REFERRAL_CODE } from "@/config/demo";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/space/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { DemoLogin } from "./DemoLogin";
import { nowMs } from "@/lib/clock";
import { Email } from "@/components/ui/Email";

export const metadata: Metadata = { title: "Accès de démonstration", robots: { index: false } };

const roleLabel = { parent: "Parent", student: "Élève", teacher: "Professeur", admin: "Équipe" } as const;

/** Uniquement en mode démo (jamais sur une instance publique de production). */
export default async function DemoPage() {
  if (!demoMode) notFound();
  const now = nowMs();
  const { data: live } = await createAdminClient()
    .from("courses")
    .select("id")
    .eq("status", "confirmed")
    .lte("starts_at", new Date(now + 15 * 60_000).toISOString())
    .gte("ends_at", new Date(now).toISOString())
    .limit(1)
    .maybeSingle();
  return (
    <div className="container-page max-w-4xl pt-10 pb-20">
      <PageHeader
        title="Accès de démonstration"
        lead="Comptes fictifs, données fictives. Un clic connecte directement au rôle choisi."
      />
      <Notice tone="info" className="mt-6">
        Paiement : {providers.payments === "stripe" ? "Stripe en mode test" : "simulé (aucune clé Stripe)"}. Cours : lien Microsoft Teams collé par le professeur (lien de démonstration).
        {localSupabase ? (
          <>
            {" "}E-mails : boîte locale Mailpit sur <a className="font-semibold underline" href="http://127.0.0.1:54324" target="_blank" rel="noreferrer">127.0.0.1:54324</a>.
          </>
        ) : (
          " Aucun e-mail n'est envoyé depuis cette démonstration."
        )}
      </Notice>
      <ul className="mt-8 grid gap-3 md:grid-cols-2">
        {DEMO_ACCOUNTS.map((a) => (
          <li key={a.email} className="flex flex-col gap-3 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">{roleLabel[a.role]}</p>
              <p className="mt-1 font-semibold text-ink">{a.label}</p>
              <p className="mt-1 text-sm text-ink-2">{a.hint}</p>
            </div>
            <p className="font-mono text-xs text-ink-2"><Email value={a.email} /> · {a.password}</p>
            <DemoLogin email={a.email} />
          </li>
        ))}
      </ul>
      <div className="mt-10 grid gap-3 text-[0.9375rem] text-ink-2">
        <p>
          <strong className="text-ink">Salle de cours en direct :</strong>{" "}
          {live ? <a className="font-semibold text-brand underline" href={`/classe/${live.id}`}>/classe/{live.id.slice(0, 8)}…</a> : "aucun cours en direct en ce moment (relancez npm run db:seed)."}{" "}
          Ouvrez-la avec Claire et avec Léa dans deux navigateurs pour voir le tableau partagé.
        </p>
        <p>
          <strong className="text-ink">Invitation élève (Hugo) :</strong>{" "}
          <a className="font-semibold text-brand underline" href={`/eleve/invitation/${DEMO_INVITATION_TOKEN}`}>créer l&apos;accès élève de Hugo</a> (déconnecté).
        </p>
        <p>
          <strong className="text-ink">Carte cadeau à utiliser :</strong>{" "}
          <a className="font-mono font-semibold text-brand underline" href={`/cadeau?code=${DEMO_GIFT_CODE}`}>{DEMO_GIFT_CODE}</a>, 12 crédits offerts par Sophie Martin.
          Connectez-vous avec un autre parent (Julie Lambert par exemple) pour l&apos;ajouter à son solde.
        </p>
        <p>
          <strong className="text-ink">Lien de parrainage :</strong>{" "}
          <a className="font-semibold text-brand underline" href={`/p/${DEMO_REFERRAL_CODE}`}>/p/{DEMO_REFERRAL_CODE}</a> (déconnecté) : inscription parrainée par Sophie Martin.
          Le nouveau compte achète ensuite un pack de 10 crédits et Sophie reçoit 1 crédit.
        </p>
      </div>
    </div>
  );
}
