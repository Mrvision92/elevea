import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getReference } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth/AuthShell";
import { OrientationForm } from "./OrientationForm";

export const metadata: Metadata = pageMetadata({
  title: "Demander conseil pour choisir un cours",
  description:
    "Décrivez la difficulté de votre enfant (matière, année, échéances) : l'équipe vous propose un professeur et un créneau adaptés sous 48 heures ouvrables.",
  path: "/orientation",
});

export default async function OrientationPage() {
  const [ref, user] = await Promise.all([getReference(), getCurrentUser()]);
  return (
    <AuthShell
      title="Demander conseil"
      lead="Vous ne savez pas quel cours choisir ? Décrivez la situation en quelques lignes : l'équipe vous répond sous 48 heures ouvrables avec une proposition de professeur et de créneau."
    >
      <OrientationForm
        levels={ref.levels.map((l) => ({ id: l.id, label: l.label, stage: l.stage }))}
        defaults={{ name: user ? `${user.firstName} ${user.lastName}`.trim() : "", email: user?.email ?? "" }}
      />
    </AuthShell>
  );
}
