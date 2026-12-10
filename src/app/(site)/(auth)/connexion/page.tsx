import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { m } from "@/i18n";
import { getCurrentUser, homeForRole } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { demoMode } from "@/lib/env";
import { AuthShell } from "@/components/auth/AuthShell";
import { Notice } from "@/components/ui/Notice";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = pageMetadata({
  title: "Se connecter à son espace",
  description:
    "Connexion à l'espace parent, élève ou professeur Elevea : solde de crédits, demandes de créneaux, cours en ligne sur Teams et comptes rendus après chaque cours.",
  path: "/connexion",
});

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const next = safeNext(sp.next, "");
  if (user) redirect(next || homeForRole[user.role]);
  return (
    <AuthShell
      title={m.auth.signInTitle}
      lead="Parents, élèves, professeurs et équipe : un seul écran de connexion."
      aside={
        <div className="space-y-4 text-[0.9375rem] text-ink-2">
          <p className="font-semibold text-ink">Pas encore de compte ?</p>
          <p>Le parent crée le compte famille, achète les crédits et ajoute ses enfants. Chaque enfant reçoit ensuite son propre accès.</p>
          <Link href={`/inscription${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="hit inline-block font-semibold text-brand underline-offset-4 hover:underline">Créer un compte parent →</Link>
          <p className="border-t border-line pt-4">Vous enseignez ? <Link href="/devenir-professeur" className="font-semibold text-brand underline-offset-4 hover:underline">Proposer votre candidature</Link></p>
          {demoMode ? (
            <p className="border-t border-line pt-4">Mode démo : <Link href="/demo" className="font-semibold text-brand underline-offset-4 hover:underline">voir les accès de démonstration</Link></p>
          ) : null}
        </div>
      }
    >
      {sp.lien === "expire" ? (
        <Notice tone="warning" className="mb-6">Ce lien a expiré ou a déjà servi. Connectez-vous, ou demandez un nouveau lien.</Notice>
      ) : null}
      {sp.motdepasse === "change" ? <Notice tone="success" className="mb-6">Mot de passe modifié. Vous pouvez vous connecter.</Notice> : null}
      <SignInForm next={next} />
    </AuthShell>
  );
}
