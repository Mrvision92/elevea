import type { Metadata } from "next";
import { m } from "@/i18n";
import { safeNext } from "@/lib/safe-next";
import { demoMode } from "@/lib/env";
import { AuthShell } from "@/components/auth/AuthShell";
import { Notice } from "@/components/ui/Notice";
import { ResendForm } from "./ResendForm";

export const metadata: Metadata = { title: "Vérifiez votre boîte e-mail", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const email = (sp.email ?? "").slice(0, 200);
  const next = safeNext(sp.next, "/");
  return (
    <AuthShell title={m.auth.checkEmailTitle} lead={email ? m.auth.checkEmailLead(email) : "Un lien de confirmation vient d'être envoyé."}>
      <div className="grid gap-6">
        {sp.prof === "1" ? (
          <Notice tone="info" title="Candidature enregistrée">
            Votre certification et votre expérience sont bien reçues. Après confirmation de l&apos;adresse, complétez votre fiche (matières, années, disponibilités) puis envoyez-la pour vérification.
          </Notice>
        ) : null}
        {demoMode ? (
          <Notice tone="info" title="En local">
            Les e-mails arrivent dans Mailpit : <a className="font-semibold text-brand underline" href="http://127.0.0.1:54324" target="_blank" rel="noreferrer">http://127.0.0.1:54324</a>
          </Notice>
        ) : null}
        <p className="text-sm text-ink-2">Rien reçu après quelques minutes ? Vérifiez les indésirables, puis renvoyez le lien.</p>
        {email ? <ResendForm email={email} next={next} /> : null}
      </div>
    </AuthShell>
  );
}
