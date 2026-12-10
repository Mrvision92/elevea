import { createHash } from "node:crypto";
import { nowMs } from "@/lib/clock";
import Link from "next/link";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AuthShell } from "@/components/auth/AuthShell";
import { Notice } from "@/components/ui/Notice";
import { InvitationSignUp } from "./InvitationSignUp";

export const metadata: Metadata = { title: "Créer ton accès élève", robots: { index: false } };

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createAdminClient();
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: inv } = await db
    .from("student_invitations")
    .select("id, expires_at, used_at, revoked_at, children!inner(first_name, student_user_id, archived_at, levels(label))")
    .eq("token_hash", hash)
    .maybeSingle();
  const valid = inv && !inv.used_at && !inv.revoked_at && Date.parse(inv.expires_at) > nowMs() && !inv.children.student_user_id && !inv.children.archived_at;
  const user = await getCurrentUser();

  if (!valid) {
    return (
      <AuthShell title="Lien d'accès expiré">
        <Notice tone="warning">Ce lien a déjà servi, a été remplacé ou a expiré (7 jours). Demande à ton parent d&apos;en créer un nouveau depuis son espace, rubrique Enfants.</Notice>
        <p className="mt-6 text-sm"><Link href="/connexion" className="font-semibold text-brand hover:underline">Tu as déjà ton accès ? Connecte-toi</Link></p>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title={`Bienvenue ${inv.children.first_name}`}
      lead={`Ton parent t'a créé un accès élève (${inv.children.levels?.label ?? ""}). Tu pourras chercher un prof, demander un créneau avec le solde de la famille et rejoindre tes cours.`}
    >
      {user ? (
        <Notice tone="warning" title="Tu es connecté·e avec un autre compte">
          Déconnecte-toi d&apos;abord, puis rouvre ce lien. <a href="/deconnexion" className="font-semibold underline">Se déconnecter</a>
        </Notice>
      ) : (
        <InvitationSignUp token={token} />
      )}
    </AuthShell>
  );
}
