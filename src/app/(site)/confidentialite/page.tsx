import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { brand } from "@/config/brand";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Politique de confidentialité",
  description:
    "Données traitées par Elevea pour les parents, élèves et professeurs : finalités, bases légales, destinataires, conservation et exercice de vos droits.",
  path: "/confidentialite",
});

export default function PrivacyPage() {
  return (
    <LegalPage title="Politique de confidentialité" updated="9 décembre 2026">
      <p>
        Cette page décrit les données traitées par {brand.name}. L&apos;éditeur doit compléter son identité (dénomination, numéro d&apos;entreprise BCE, adresse) avant toute mise en ligne publique.
      </p>
      <h2>Données collectées</h2>
      <ul>
        <li>Compte parent : prénom, nom, adresse e-mail, mot de passe (chiffré par le fournisseur d&apos;authentification).</li>
        <li>Enfant : prénom, année scolaire, enseignement (francophone ou néerlandophone), région facultative. Aucune date de naissance, aucune photo.</li>
        <li>Compte élève : adresse e-mail et mot de passe choisis par l&apos;élève via le lien de son parent.</li>
        <li>Professeur : identité, certification et pièces justificatives (visibles uniquement par l&apos;équipe de vérification), expérience, disponibilités.</li>
        <li>Cours : demandes, présences, comptes rendus, avis, contenu du tableau partagé et documents PDF du cours.</li>
        <li>Paiements : montant, nombre de crédits, moyen de paiement (type uniquement). Les données de carte sont traitées par Stripe et ne transitent pas par nos serveurs.</li>
      </ul>
      <h2>Finalités et bases légales</h2>
      <ul>
        <li>Exécution du service (comptes, réservations, cours, crédits) : contrat.</li>
        <li>Vérification des professeurs et sécurité des mineurs : intérêt légitime.</li>
        <li>Comptabilité des paiements : obligation légale.</li>
      </ul>
      <h2>Destinataires</h2>
      <ul>
        <li>Supabase (hébergement de la base, authentification, fichiers).</li>
        <li>Stripe (paiement par carte, Bancontact et PayPal).</li>
        <li>Microsoft Teams : le cours a lieu dans la réunion créée par le professeur ; les conditions de Microsoft s&apos;y appliquent.</li>
        <li>Le fournisseur d&apos;envoi d&apos;e-mails choisi par l&apos;éditeur.</li>
      </ul>
      <h2>Durées de conservation</h2>
      <p>Les données de compte sont conservées tant que le compte est actif, puis supprimées ou anonymisées. Les pièces comptables sont conservées pendant la durée légale.</p>
      <h2>Vos droits</h2>
      <p>Accès, rectification, effacement, limitation, portabilité et opposition : écrivez à l&apos;adresse de contact. Vous pouvez aussi introduire une réclamation auprès de l&apos;Autorité de protection des données (APD).</p>
    </LegalPage>
  );
}
