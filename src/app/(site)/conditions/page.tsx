import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { brand } from "@/config/brand";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Conditions d'utilisation",
  description:
    "Crédits (1 crédit = 1 heure de cours, 2 crédits par cours de 120 minutes), validation des groupes de 4, cours sur Microsoft Teams, remboursements et vérification des professeurs.",
  path: "/conditions",
});

export default function TermsPage() {
  return (
    <LegalPage title="Conditions d'utilisation" updated="10 décembre 2026">
      <p>Ces conditions résument le fonctionnement du service {brand.name}. L&apos;éditeur doit les compléter (identité, médiation, droit applicable) avant toute mise en ligne publique.</p>
      <h2>Crédits</h2>
      <ul>
        <li>1 crédit = 1 heure de cours en ligne, pour un élève, au prix affiché au moment de l&apos;achat (à ce jour, TVAC : 15 € l&apos;heure à l&apos;unité, 13,50 € dans le pack de 10 crédits, 12 € dans le pack de 20 crédits). Un cours dure 120 minutes et utilise 2 crédits.</li>
        <li>Une demande de créneau réserve 2 crédits. Ils sont débités uniquement quand le professeur a accepté 4 élèves et que le cours est validé.</li>
        <li>Si le groupe n&apos;est pas complet à l&apos;échéance (24 heures avant le cours), si la demande est refusée ou retirée, ou si le cours est annulé, les crédits redeviennent disponibles.</li>
        <li>Les crédits non utilisés peuvent être remboursés sur demande à l&apos;équipe.</li>
      </ul>
      <h2>Cartes cadeaux, parrainage et anniversaires</h2>
      <ul>
        <li>Une carte cadeau contient 6, 12 ou 18 crédits. Elle est activée au paiement, utilisable une seule fois par un compte parent, et valable 2 ans à compter de son activation. Les crédits ajoutés suivent ensuite les règles ci-dessus.</li>
        <li>Une carte cadeau non utilisée peut être remboursée en entier à l&apos;acheteur, sur demande à l&apos;équipe ; son code est alors annulé.</li>
        <li>Parrainage : quand une famille s&apos;inscrit avec le code ou le lien d&apos;un parent, puis achète au moins 10 crédits en une fois, le parrain reçoit 1 crédit offert, une seule fois par famille parrainée. Le code doit être indiqué avant le premier achat de crédits.</li>
        <li>Anniversaire : le jour de l&apos;anniversaire d&apos;un élève, 1 crédit est ajouté au solde de sa famille, une fois par an, si la date est renseignée depuis au moins 30 jours et que l&apos;élève a déjà suivi un cours validé.</li>
        <li>Les crédits offerts (parrainage, anniversaire) ne sont pas remboursables en argent.</li>
      </ul>
      <h2>Cours</h2>
      <ul>
        <li>Les cours ont lieu sur Microsoft Teams, via le lien fourni par le professeur aux 4 élèves confirmés.</li>
        <li>Un compte élève est créé par le parent, qui reste responsable du compte famille et des achats.</li>
        <li>Chacun s&apos;engage à un comportement respectueux. Un problème peut être signalé depuis la salle de cours.</li>
      </ul>
      <h2>Professeurs</h2>
      <ul>
        <li>Une fiche n&apos;est publiée qu&apos;après vérification d&apos;une certification valable et de l&apos;expérience déclarée.</li>
        <li>Les avis ne peuvent être laissés que par une famille dont l&apos;enfant a suivi un cours validé avec ce professeur.</li>
      </ul>
    </LegalPage>
  );
}
