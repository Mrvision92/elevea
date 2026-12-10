import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { getCurrentUser, homeForRole } from "@/lib/auth";
import { getReference } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { AuthShell } from "@/components/auth/AuthShell";
import { TeacherSignUpForm } from "./TeacherSignUpForm";
import { unitPriceRangeLabel } from "@/lib/pricing";

export const metadata: Metadata = pageMetadata({
  title: "Devenir professeur en ligne : groupes de 4 élèves",
  description:
    "Enseignant certifié (AESI, AESS, CAP…) ? Donnez des cours de 120 minutes sur Teams à des groupes de 4 élèves, de la 1re primaire à la 6e secondaire.",
  path: "/devenir-professeur",
});

export default async function BecomeTeacherPage() {
  const [user, ref] = await Promise.all([getCurrentUser(), getReference()]);
  if (user) redirect(user.role === "teacher" ? "/prof/profil" : homeForRole[user.role]);
  return (
    <AuthShell
      wide
      title="Devenir professeur"
      lead="Vous fixez vos disponibilités, vous acceptez les élèves un par un, et le cours a lieu dès que le groupe compte 4 élèves."
      aside={
        <div className="grid gap-5 text-[0.9375rem] text-ink-2">
          <div>
            <p className="font-semibold text-ink">Ce qui est demandé</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Une certification pédagogique valable (AESI, AESS, CAP, CAPAES, master didactique, lerarenopleiding…), en PDF ou en photo lisible.</li>
              <li>Votre expérience d&apos;enseignement, décrite concrètement.</li>
              <li>Ensuite : matières, années, région, disponibilités et une courte présentation.</li>
            </ul>
          </div>
          <div className="border-t border-line pt-5">
            <p className="font-semibold text-ink">Comment ça se passe</p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <li>L&apos;équipe vérifie la pièce (validité, nom, établissement).</li>
              <li>Votre fiche est publiée avec la mention « certification vérifiée ».</li>
              <li>Les créneaux se génèrent depuis vos disponibilités, en temps réel.</li>
              <li>Les cours ont lieu sur Microsoft Teams : vous collez le lien de la réunion.</li>
            </ol>
          </div>
          <p className="border-t border-line pt-5 text-sm">
            Côté familles : {unitPriceRangeLabel(ref.settings.creditPacks, formatPrice, ref.settings.creditsPerCourse)} par élève et par cours de {ref.settings.courseMinutes} minutes ({ref.settings.creditsPerCourse} crédits d&apos;une heure), selon le pack.
          </p>
          <p className="text-sm">
            Déjà un compte ? <Link href="/connexion?next=/prof" className="font-semibold text-brand hover:underline">Se connecter</Link>
          </p>
        </div>
      }
    >
      <TeacherSignUpForm maxYear={new Date().getFullYear()} />
    </AuthShell>
  );
}
