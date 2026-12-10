import { redirect } from "next/navigation";

/** Lien court de parrainage : elevea.be/p/CODE → inscription avec le code. */
export default async function ReferralLink({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = code.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6);
  redirect(clean.length === 6 ? `/inscription?parrain=${clean}` : "/inscription");
}
