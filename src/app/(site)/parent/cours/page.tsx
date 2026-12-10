import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getFamilyChildren, getFamilyRequests, splitRequests } from "@/lib/family";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { RequestCard } from "@/components/family/RequestCard";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Cours et demandes" };

export default async function ParentCourses() {
  const user = await requireUser(["parent"], "/parent/cours");
  const [children, requests] = await Promise.all([getFamilyChildren(user), getFamilyRequests(user)]);
  const { upcoming, waiting, past, closed } = splitRequests(requests);
  const multi = children.length > 1;
  const sections = [
    { id: "valides", title: "Cours validés à venir", list: upcoming, empty: "Aucun cours validé à venir." },
    { id: "attente", title: "Demandes en cours", list: waiting, empty: "Aucune demande en attente." },
    { id: "passes", title: "Cours terminés", list: past, empty: "Aucun cours terminé pour l'instant." },
    { id: "clos", title: "Demandes closes", list: closed, empty: "Rien ici." },
  ];
  return (
    <div className="grid gap-10">
      <PageHeader title="Cours et demandes" lead="Chaque demande réserve 2 crédits (un cours de 2 h). Ils ne sont débités qu'à la validation du cours, avec 4 élèves." actions={<ButtonLink href="/professeurs">Nouvelle demande</ButtonLink>} />
      {sections.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="grid gap-4">
          <h2 id={s.id} className="text-xl font-semibold text-ink">
            {s.title} <span className="text-base font-normal text-muted tnum">({s.list.length})</span>
          </h2>
          {s.list.length ? (
            <div className="grid gap-4 lg:grid-cols-2">{s.list.map((r) => <RequestCard key={r.id} r={r} student={false} showChild={multi} />)}</div>
          ) : (
            <EmptyState title={s.empty} />
          )}
        </section>
      ))}
    </div>
  );
}
