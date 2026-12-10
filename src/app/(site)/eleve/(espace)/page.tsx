import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCreditBalance, getFamilyChildren, getFamilyRequests, splitRequests } from "@/lib/family";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { RequestCard } from "@/components/family/RequestCard";

export const metadata: Metadata = { title: "Mes cours" };

export default async function StudentHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["student"], "/eleve");
  const [kids, balance, requests] = await Promise.all([getFamilyChildren(user), getCreditBalance(user), getFamilyRequests(user)]);
  const me = kids[0];
  const { upcoming, waiting, past } = splitRequests(requests);
  const searchHref = me ? `/professeurs?cote=${me.community}&niveau=${me.levelSlug}${me.regionSlug ? `&region=${me.regionSlug}` : ""}` : "/professeurs";

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow={me ? `${me.levelLabel} · ${me.community === "nl" ? "néerlandophone" : "francophone"}` : undefined}
        title={`Salut ${me?.firstName ?? user.firstName}`.trim()}
        actions={<ButtonLink href={searchHref}>Trouver un prof</ButtonLink>}
      />
      {sp.demande === "envoyee" ? (
        <Notice tone="success" role="status" title="Demande envoyée">
          Le prof va l&apos;accepter ou la refuser. Tu seras prévenu·e ici et par e-mail, et encore quand le groupe de 4 sera complet.
        </Notice>
      ) : null}
      <p className="text-sm text-ink-2 tnum">
        Solde familial : <strong className="text-ink">{balance.available} crédit{balance.available > 1 ? "s" : ""}</strong>
        {balance.available < 2 ? " — un cours de 2 h utilise 2 crédits : demande à ton parent d'en acheter depuis son espace." : " · un cours de 2 h utilise 2 crédits."}
      </p>

      <section aria-labelledby="prochains" className="grid gap-4">
        <h2 id="prochains" className="text-xl font-semibold text-ink">Tes prochains cours</h2>
        {upcoming.length ? (
          <div className="grid gap-4 lg:grid-cols-2">{upcoming.map((r) => <RequestCard key={r.id} r={r} student showChild={false} />)}</div>
        ) : (
          <EmptyState title="Pas encore de cours validé">Un cours est validé quand le prof a accepté 4 élèves.</EmptyState>
        )}
      </section>

      <section aria-labelledby="attente" className="grid gap-4">
        <h2 id="attente" className="text-xl font-semibold text-ink">Tes demandes</h2>
        {waiting.length ? (
          <div className="grid gap-4 lg:grid-cols-2">{waiting.map((r) => <RequestCard key={r.id} r={r} student showChild={false} />)}</div>
        ) : (
          <EmptyState title="Aucune demande en attente">
            <Link href={searchHref} className="font-semibold text-brand underline">Choisis un prof et une heure</Link>
          </EmptyState>
        )}
      </section>

      {past.length ? (
        <section aria-labelledby="passes" className="grid gap-4">
          <h2 id="passes" className="text-xl font-semibold text-ink">Cours terminés</h2>
          <div className="grid gap-4 lg:grid-cols-2">{past.slice(0, 4).map((r) => <RequestCard key={r.id} r={r} student showChild={false} />)}</div>
        </section>
      ) : null}
    </div>
  );
}
