import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getFamilyRequests, splitRequests } from "@/lib/family";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { RequestCard } from "@/components/family/RequestCard";

export const metadata: Metadata = { title: "Comptes rendus" };

export default async function StudentReports() {
  const user = await requireUser(["student"], "/eleve/comptes-rendus");
  const { past } = splitRequests(await getFamilyRequests(user));
  return (
    <div className="grid gap-8">
      <PageHeader title="Comptes rendus" lead="Après chaque cours, ton prof note ce qui est acquis, ce qu'il reste à revoir et le travail conseillé." />
      {past.length ? (
        <div className="grid gap-4 lg:grid-cols-2">{past.map((r) => <RequestCard key={r.id} r={r} student showChild={false} />)}</div>
      ) : (
        <EmptyState title="Pas encore de compte rendu" />
      )}
    </div>
  );
}
