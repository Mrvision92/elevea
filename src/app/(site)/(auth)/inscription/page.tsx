import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { m } from "@/i18n";
import { getCurrentUser, homeForRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/safe-next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = pageMetadata({
  title: "Créer un compte parent",
  description:
    "Créez le compte famille : ajoutez vos enfants, achetez des crédits (1 crédit = 1 heure, 2 crédits par cours de 2 h) et demandez un créneau avec un professeur certifié.",
  path: "/inscription",
});

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeForRole[user.role]);
  const next = safeNext(sp.next, "/parent/enfants");
  // Lien de parrainage : on affiche qui recommande Elevea (prénom et initiale seulement).
  const code = (sp.parrain ?? "").toUpperCase();
  let referral: { code: string; name: string } | undefined;
  if (/^[A-Z2-9]{6}$/.test(code)) {
    const { data: p } = await createAdminClient().from("profiles").select("first_name, last_name").eq("referral_code", code).eq("role", "parent").maybeSingle();
    if (p) referral = { code, name: `${p.first_name}${p.last_name ? ` ${p.last_name.charAt(0)}.` : ""}`.trim() || "Une famille" };
  }
  return (
    <AuthShell
      title={m.auth.signUpTitle}
      lead="Le compte famille porte le solde de crédits. Vous ajouterez ensuite vos enfants et leur enverrez leur propre accès."
      aside={
        <ol className="grid gap-4 text-[0.9375rem] text-ink-2">
          {[
            ["Créez le compte", "Confirmez votre adresse e-mail."],
            ["Ajoutez vos enfants", "Prénom, année, enseignement francophone ou néerlandophone."],
            ["Achetez des crédits", "1 crédit = 1 heure : 15 € à l'unité, 12 € en pack de 20. Un cours de 2 h utilise 2 crédits. Visa, Bancontact ou PayPal."],
            ["Demandez un créneau", "Vous ou votre enfant. Les crédits ne sont débités qu'à la validation du groupe de 4."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-brand ring-1 ring-line tnum">{i + 1}</span>
              <span><strong className="block text-ink">{t}</strong>{d}</span>
            </li>
          ))}
          <li className="border-t border-line pt-4 text-sm">
            Vous êtes élève ? Demandez à votre parent de vous envoyer votre lien d&apos;accès depuis son espace.
          </li>
        </ol>
      }
    >
      <SignUpForm next={next} referral={referral} />
      <p className="mt-6 text-sm text-ink-2">
        {m.auth.hasAccount} <Link href="/connexion" className="font-semibold text-brand hover:underline">{m.auth.submitSignIn}</Link>
      </p>
    </AuthShell>
  );
}
