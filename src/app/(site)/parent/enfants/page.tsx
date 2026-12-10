import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getReference } from "@/lib/catalog";
import { getFamilyChildren } from "@/lib/family";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/safe-next";
import { PageHeader, Panel } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { AddChildForm, ArchiveChildButton, EditChildForm, InvitationForm } from "./ChildForms";

export const metadata: Metadata = { title: "Enfants" };

export default async function ChildrenPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["parent"], "/parent/enfants");
  const [children, ref] = await Promise.all([getFamilyChildren(user), getReference()]);
  const { data: invites } = children.length
    ? await createAdminClient()
        .from("student_invitations")
        .select("child_id")
        .in("child_id", children.map((c) => c.id))
        .is("used_at", null)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
    : { data: [] };
  const pendingInvite = new Set((invites ?? []).map((i) => i.child_id));
  const levels = ref.levels.map((l) => ({ id: l.id, label: l.label, stage: l.stage }));
  const regions = ref.regions.map((r) => ({ id: r.id, name: r.name }));
  const next = safeNext(sp.next, "");

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Enfants"
        lead="Prénom, année et enseignement servent à proposer les bons groupes : les 4 élèves d'un cours sont de la même année. Chaque enfant peut avoir son propre accès pour demander des créneaux avec le solde familial."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {children.map((c) => (
          <Panel key={c.id} title={c.firstName} id={`enfant-${c.id}`} action={c.hasStudentAccount ? <Badge tone="success">Accès élève actif</Badge> : <Badge>Sans accès élève</Badge>}>
            <div className="grid gap-5">
              <EditChildForm child={{ id: c.id, levelId: c.levelId, community: c.community, regionId: c.regionId, birthDay: c.birthDay, birthMonth: c.birthMonth }} levels={levels} regions={regions} />
              {!c.hasStudentAccount ? (
                <div className="border-t border-line pt-4">
                  <InvitationForm childId={c.id} firstName={c.firstName} hasPending={pendingInvite.has(c.id)} />
                </div>
              ) : null}
              <div className="border-t border-line pt-4">
                <ArchiveChildButton childId={c.id} firstName={c.firstName} />
              </div>
            </div>
          </Panel>
        ))}
        <Panel title="Ajouter un enfant" id="ajouter">
          <AddChildForm levels={levels} regions={regions} next={next || undefined} />
        </Panel>
      </div>
    </div>
  );
}
