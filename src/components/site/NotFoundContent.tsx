import { ButtonLink } from "@/components/ui/Button";

export function NotFoundContent() {
  return (
    <div className="container-page max-w-2xl pt-16 pb-24 md:pt-24">
      <p className="text-sm font-semibold text-brand">Erreur 404</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink">Page introuvable</h1>
      <p className="mt-4 text-ink-2">
        Cette page n&apos;existe pas ou n&apos;est plus disponible. La fiche d&apos;un professeur peut avoir été retirée.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/professeurs">Voir les professeurs</ButtonLink>
        <ButtonLink href="/" variant="secondary">Retour à l&apos;accueil</ButtonLink>
      </div>
    </div>
  );
}
