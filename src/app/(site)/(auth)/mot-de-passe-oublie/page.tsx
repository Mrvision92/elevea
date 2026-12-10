import type { Metadata } from "next";
import { m } from "@/i18n";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title={m.auth.resetTitle} lead="Indiquez l'adresse du compte : vous recevrez un lien pour choisir un nouveau mot de passe.">
      <ResetForm />
    </AuthShell>
  );
}
