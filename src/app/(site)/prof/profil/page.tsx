import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { formatDate } from "@/lib/format";
import { m } from "@/i18n";
import { PageHeader, Panel } from "@/components/space/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { Badge } from "@/components/ui/Badge";
import { Portrait } from "@/components/ui/Portrait";
import { SubmitApplicationButton } from "@/components/prof/forms";
import { DocumentForm, PortraitForm, ProfileForm, type SubjectGroup } from "@/components/prof/profile-forms";
import { teacherStatusLabel } from "../_data";

export const metadata: Metadata = { title: "Ma fiche professeur", robots: { index: false } };

const missingLabels: Record<string, string> = {
  display_name: "Nom affiché",
  headline: "Accroche (10 caractères minimum)",
  bio: "Présentation (80 caractères minimum)",
  subjects: "Au moins une matière",
  levels: "Au moins une année scolaire",
  region: "Région",
  experience_years: "Années d'enseignement",
  experience: "Description de l'expérience (80 caractères minimum)",
  certification_title: "Intitulé de la certification",
  certification_document: "Copie de la certification (pièce non refusée)",
};
const docKind: Record<string, string> = {
  certification: "Certification",
  diplome: "Diplôme",
  experience: "Expérience",
  identite: "Identité",
  autre: "Autre",
};
const docStatus = {
  pending: { label: "En vérification", tone: "warning" },
  verified: { label: "Vérifiée", tone: "success" },
  rejected: { label: "Refusée", tone: "danger" },
} as const;

export default async function TeacherProfilePage() {
  const user = await requireUser(["teacher"], "/prof/profil");
  const db = createAdminClient();
  const [{ data: p }, { data: docs }, { data: missing }, ref] = await Promise.all([
    db.from("teacher_profiles").select("*").eq("user_id", user.id).single(),
    db.from("teacher_documents").select("id, kind, label, status, valid_until, review_note, created_at").eq("teacher_id", user.id).order("created_at", { ascending: false }),
    db.rpc("teacher_application_missing", { p_teacher: user.id }),
    getReference(),
  ]);
  if (!p) return <Notice tone="danger">Profil professeur introuvable.</Notice>;

  const status = p.status;
  const certEditable = status === "draft" || status === "changes_requested";
  const canSubmit = status === "draft" || status === "changes_requested";
  const missingList = (missing ?? []) as string[];

  const subjectGroups: SubjectGroup[] = [];
  for (const c of ["fr", "nl"] as const)
    for (const st of ["secondaire", "primaire"] as const) {
      const options = ref.subjects.filter((s) => s.isOpen && s.community === c && s.stage === st).map((s) => ({ id: s.id, label: c === "nl" ? `${s.name} (${s.nameFr})` : s.name }));
      if (options.length) subjectGroups.push({ label: `${m.communitiesShort[c]} · ${m.stages[st]}`, options });
    }
  const levelGroups: SubjectGroup[] = (["primaire", "secondaire"] as const).map((st) => ({
    label: m.stages[st]!,
    options: ref.levels.filter((l) => l.stage === st).map((l) => ({ id: l.id, label: l.label })),
  }));

  return (
    <div className="grid gap-8">
      <PageHeader
        title={status === "approved" ? "Ma fiche" : "Ma candidature"}
        lead="Ce que les familles voient avant de demander un créneau. Seule l'initiale de votre nom est affichée."
        actions={
          status === "approved" && p.slug ? (
            <Link href={`/professeurs/${p.slug}`} className="hit text-sm font-semibold text-brand underline-offset-4 hover:underline">
              Voir ma fiche publique →
            </Link>
          ) : null
        }
      />

      <Notice
        tone={status === "approved" ? "success" : status === "changes_requested" || status === "suspended" ? "warning" : "info"}
        title={`Statut : ${teacherStatusLabel[status]}`}
      >
        {status === "draft"
          ? "Complétez les éléments ci-dessous puis envoyez votre candidature. L'équipe vérifie votre certification et votre expérience avant de publier la fiche."
          : status === "in_review"
            ? "Votre candidature est en cours de vérification. Vous pouvez encore ajuster la présentation."
            : status === "changes_requested"
              ? `L'équipe demande des compléments${p.review_note ? ` : « ${p.review_note} »` : "."} Corrigez puis renvoyez.`
              : status === "suspended"
                ? "Votre fiche n'est plus visible. Contactez l'équipe."
                : "Votre fiche est publiée avec la mention « certification vérifiée »."}
      </Notice>

      {canSubmit ? (
        <Panel title="Avant l'envoi">
          {missingList.length ? (
            <>
              <p className="text-sm text-ink-2">Il manque encore :</p>
              <ul className="mt-2 mb-4 list-disc space-y-1 pl-5 text-sm text-ink">
                {missingList.map((k) => (
                  <li key={k}>{missingLabels[k] ?? k}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mb-4 text-sm text-ink-2">Tout est prêt. Après l&apos;envoi, l&apos;équipe vérifie votre pièce et vous prévient par e-mail.</p>
          )}
          <SubmitApplicationButton disabled={missingList.length > 0} />
        </Panel>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Panel>
            <ProfileForm
              certEditable={certEditable}
              maxYear={new Date().getFullYear()}
              subjectGroups={subjectGroups}
              levelGroups={levelGroups}
              regions={ref.regions.map((r) => ({ id: r.id, label: r.name }))}
              initial={{
                display_name: p.display_name,
                headline: p.headline,
                bio: p.bio,
                approach: p.approach,
                city: p.city ?? "",
                region_id: p.region_id ?? "",
                experience_years: p.experience_years === null ? "" : String(p.experience_years),
                experience: p.experience,
                certification_title: p.certification_title,
                certification_issuer: p.certification_issuer,
                certification_year: p.certification_year === null ? "" : String(p.certification_year),
                subject_ids: p.subject_ids,
                level_ids: p.level_ids,
              }}
            />
          </Panel>
        </div>
        <div className="grid content-start gap-6 lg:col-span-4">
          <Panel title="Photo">
            <div className="mb-4">
              <Portrait name={p.display_name || user.firstName} path={p.portrait_path} alt={p.portrait_alt} size={96} rounded="card" />
            </div>
            <PortraitForm hasPortrait={Boolean(p.portrait_path)} alt={p.portrait_alt ?? ""} />
          </Panel>
          <Panel title="Pièces justificatives">
            {docs?.length ? (
              <ul className="mb-5 divide-y divide-line">
                {docs.map((d) => {
                  const st = docStatus[d.status];
                  return (
                    <li key={d.id} className="py-3">
                      <p className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">{d.label}</span>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </p>
                      <p className="text-xs text-muted">
                        {docKind[d.kind] ?? d.kind} · déposée le {formatDate(d.created_at)}
                        {d.valid_until ? ` · valable jusqu'au ${formatDate(d.valid_until)}` : ""}
                      </p>
                      {d.review_note ? <p className="mt-1 text-sm text-ink-2">Note de l&apos;équipe : {d.review_note}</p> : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-ink-2">Aucune pièce déposée.</p>
            )}
            <DocumentForm />
          </Panel>
        </div>
      </div>
    </div>
  );
}
