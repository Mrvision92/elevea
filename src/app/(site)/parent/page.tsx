import Link from "next/link";
import { TabIcon } from "@/components/space/TabIcon";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCreditBalance, getFamilyChildren, getFamilyRequests, splitRequests } from "@/lib/family";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { RequestCard } from "@/components/family/RequestCard";

export const metadata: Metadata = { title: "Espace parent" };

export default async function ParentHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser(["parent"], "/parent");
  const [children, balance, requests] = await Promise.all([getFamilyChildren(user), getCreditBalance(user), getFamilyRequests(user)]);
  const { upcoming, waiting, past } = splitRequests(requests);
  const toReview = past.filter((r) => !r.review).slice(0, 2);
  const multi = children.length > 1;

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Espace parent"
        title={`Bonjour ${user.firstName || ""}`.trim()}
        actions={<ButtonLink href="/professeurs">Trouver un prof</ButtonLink>}
      />
      {sp.demande === "envoyee" ? (
        <Notice tone="success" role="status" title="Demande envoyée">
          2 crédits sont réservés (un cours de 2 h). Vous serez prévenu dans votre espace et par e-mail dès que le professeur répond, puis quand le groupe de 4 est complet.
        </Notice>
      ) : null}
      {!user.emailConfirmed ? <Notice tone="warning">Confirmez votre adresse e-mail pour recevoir les validations de cours.</Notice> : null}

      <div className="grid gap-4 md:grid-cols-3">
        <section aria-labelledby="solde" className="rounded-[var(--radius-card)] bg-ink p-6 text-white md:col-span-1">
          <h2 id="solde" className="text-sm font-semibold text-white/70">Solde de crédits</h2>
          <p className="mt-2 text-5xl font-semibold tracking-tight tnum">{balance.available}</p>
          <p className="mt-1 text-sm text-white/70 tnum">
            disponible{balance.available > 1 ? "s" : ""}
            {balance.reserved ? ` · ${balance.reserved} réservé${balance.reserved > 1 ? "s" : ""} par des demandes` : ""}
          </p>
          <ButtonLink href="/parent/credits" variant="secondary" size="sm" className="mt-5">Acheter des crédits</ButtonLink>
        </section>
        <Panel title="Vos enfants" id="enfants" className="md:col-span-2" action={<Link href="/parent/enfants" className="hit text-sm font-semibold text-brand hover:underline">Gérer</Link>}>
          {children.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {children.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
                  <span>
                    <span className="block font-semibold text-ink">{c.firstName}</span>
                    <span className="text-sm text-ink-2">{c.levelLabel} · {c.community === "nl" ? "néerlandophone" : "francophone"}</span>
                  </span>
                  <Link href={`/professeurs?cote=${c.community}&niveau=${c.levelSlug}${c.regionSlug ? `&region=${c.regionSlug}` : ""}`} className="hit shrink-0 text-sm font-semibold text-brand hover:underline">
                    Chercher
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Ajoutez votre premier enfant">
              Prénom, année et enseignement suffisent. <Link href="/parent/enfants" className="font-semibold text-brand underline">Ajouter un enfant</Link>
            </EmptyState>
          )}
        </Panel>
      </div>

      <section aria-labelledby="prochains" className="grid gap-4">
        <h2 id="prochains" className="text-xl font-semibold text-ink">Prochains cours validés</h2>
        {upcoming.length ? (
          <div className="grid gap-4 lg:grid-cols-2">{upcoming.map((r) => <RequestCard key={r.id} r={r} student={false} showChild={multi} />)}</div>
        ) : (
          <EmptyState title="Aucun cours validé à venir">Un cours est validé quand le professeur a accepté 4 élèves.</EmptyState>
        )}
      </section>

      <section aria-labelledby="attente" className="grid gap-4">
        <h2 id="attente" className="text-xl font-semibold text-ink">Demandes en cours</h2>
        {waiting.length ? (
          <div className="grid gap-4 lg:grid-cols-2">{waiting.map((r) => <RequestCard key={r.id} r={r} student={false} showChild={multi} />)}</div>
        ) : (
          <EmptyState title="Aucune demande en attente">
            <Link href="/professeurs" className="font-semibold text-brand underline">Choisir un professeur et un créneau</Link>
          </EmptyState>
        )}
      </section>

      {toReview.length ? (
        <section aria-labelledby="avis" className="grid gap-4">
          <h2 id="avis" className="text-xl font-semibold text-ink">Cours terminés</h2>
          <div className="grid gap-4 lg:grid-cols-2">{toReview.map((r) => <RequestCard key={r.id} r={r} student={false} showChild={multi} />)}</div>
          <Link href="/parent/cours" className="text-sm font-semibold text-brand hover:underline">Tout l&apos;historique →</Link>
        </section>
      ) : null}

      <nav aria-label="Aussi dans votre espace" className="grid gap-3 sm:grid-cols-2">
        {[
          { href: "/parent/guides", icon: "book" as const, title: "Guides et vidéos", body: "Vos achats de la boutique, partagés avec vos enfants." },
          { href: "/parent/cadeaux", icon: "gift" as const, title: "Cadeaux et parrainage", body: "Offrir une carte cadeau, parrainer une famille, utiliser un code." },
        ].map((l) => (
          <Link key={l.href} href={l.href} className="lift group flex items-center gap-4 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <TabIcon name={l.icon} className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{l.title}</span>
              <span className="block text-sm text-ink-2">{l.body}</span>
            </span>
            <span aria-hidden className="text-brand transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-1">→</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
