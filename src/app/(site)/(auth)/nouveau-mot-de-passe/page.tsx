import type { Metadata } from "next";
import { m } from "@/i18n";
import { AuthShell } from "@/components/auth/AuthShell";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default function NewPasswordPage() {
  return (
    <AuthShell title={m.auth.newPasswordTitle}>
      <NewPasswordForm />
    </AuthShell>
  );
}
