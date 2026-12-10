/** Libellés de l'administration (codes SQL → français). */

export const adminErrors: Record<string, string> = {
  technique: "Erreur technique : l'action n'a pas été enregistrée. Réessayez.",
  forbidden: "Action réservée à l'équipe.",
  not_found: "Élément introuvable.",
  invalid: "Valeurs invalides.",
  invalid_decision: "Décision inconnue.",
  certification_not_verified:
    "Publication refusée : aucune certification vérifiée et encore valable. Vérifiez d'abord la pièce (statut « vérifiée », date de validité non dépassée).",
  experience_missing: "Publication refusée : l'expérience n'est pas renseignée (années et description de 80 caractères minimum).",
  note_required: "Un message au professeur est obligatoire pour cette décision.",
  not_cancellable: "Ce cours ne peut plus être annulé (déjà terminé, annulé ou passé).",
  reason_required: "Indiquez un motif d'au moins 5 caractères.",
  not_debited: "Aucun crédit n'a été débité pour cette demande.",
  already_refunded: "Les crédits ont déjà été rendus pour cette demande.",
  insufficient: "Le solde disponible deviendrait négatif.",
  not_refundable: "Ce paiement ne peut pas être remboursé.",
  too_many_credits: "Plus de crédits que ce qui reste remboursable sur ce paiement.",
  gift_card_whole: "Une carte cadeau se rembourse en entier.",
  gift_card_used: "Cette carte cadeau a déjà été utilisée (ou annulée) : elle n'est plus remboursable.",
  credits_in_use: "Ces crédits sont réservés ou déjà utilisés : seuls les crédits disponibles sont remboursables.",
  stripe_error: "Stripe a refusé le remboursement : il est marqué en échec et les crédits sont rendus au solde.",
  error: "L'action n'a pas abouti.",
  guardian_not_found: "Aucun compte parent avec cette adresse.",
  confirm_required: "Cochez la case de confirmation.",
  product_no_file: "Ajoutez le fichier avant de publier ce produit.",
};

export const adminOk: Record<string, string> = {
  doc_verifie: "Pièce marquée comme vérifiée.",
  doc_refuse: "Pièce refusée.",
  doc_attente: "Pièce remise en attente.",
  approve: "Fiche publiée : le professeur est prévenu ; ses créneaux sont générés à partir de ses disponibilités.",
  reinstate: "Professeur rétabli : fiche republiée.",
  changes: "Demande de compléments envoyée au professeur.",
  suspend: "Professeur suspendu : fiche retirée, groupes en formation annulés et crédits libérés.",
  cours_annule: "Cours annulé : les familles sont prévenues, les crédits réservés libérés et les crédits débités rendus.",
  creneau_ferme: "Créneau libre retiré.",
  credit_rendu: "Crédits rendus à la famille.",
  rembourse: "Remboursement enregistré.",
  rembourse_attente: "Remboursement envoyé à Stripe, en attente de confirmation.",
  ajuste: "Solde ajusté.",
  avis_masque: "Avis masqué.",
  avis_visible: "Avis de nouveau visible.",
  incident_resolu: "Signalement clôturé.",
  incident_rouvert: "Signalement rouvert.",
  orientation: "Demande de conseil mise à jour.",
  emails: "Envoi effectué.",
  emails_relance: "E-mail remis dans la file d'envoi.",
  maintenance: "Maintenance exécutée.",
  produit_cree: "Produit ajouté.",
  produit_modifie: "Produit enregistré.",
  produit_publie: "Produit publié dans la boutique.",
  produit_retire: "Produit retiré de la boutique : les familles qui l'ont acheté gardent l'accès.",
};

export const teacherStatusLabel: Record<string, string> = {
  draft: "Brouillon",
  in_review: "À vérifier",
  approved: "Publié",
  changes_requested: "Compléments demandés",
  suspended: "Suspendu",
};
export const teacherStatusTone: Record<string, "neutral" | "brand" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  in_review: "brand",
  approved: "success",
  changes_requested: "warning",
  suspended: "danger",
};

export const documentStatusLabel: Record<string, string> = { pending: "À vérifier", verified: "Vérifiée", rejected: "Refusée" };
export const documentKindLabel: Record<string, string> = {
  certification: "Certification",
  diplome: "Diplôme",
  experience: "Attestation d'expérience",
  identite: "Pièce d'identité",
  autre: "Autre",
};

export const courseStatusLabel: Record<string, string> = {
  open: "Créneau libre",
  forming: "En formation",
  confirmed: "Validé",
  cancelled: "Annulé",
  completed: "Terminé",
};
export const courseStatusTone: Record<string, "neutral" | "brand" | "success" | "warning" | "danger"> = {
  open: "neutral",
  forming: "brand",
  confirmed: "success",
  cancelled: "danger",
  completed: "neutral",
};

export const requestStatusLabel: Record<string, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  declined: "Refusée",
  cancelled: "Retirée",
  expired: "Expirée",
};

export const paymentStatusLabel: Record<string, string> = {
  created: "Créé",
  pending: "En cours",
  paid: "Payé",
  failed: "Échoué",
  expired: "Expiré",
  refunded: "Remboursé",
  partially_refunded: "Remboursé en partie",
};
export const paymentStatusTone: Record<string, "neutral" | "brand" | "success" | "warning" | "danger"> = {
  created: "neutral",
  pending: "brand",
  paid: "success",
  failed: "danger",
  expired: "neutral",
  refunded: "warning",
  partially_refunded: "warning",
};

export const refundStatusLabel: Record<string, string> = { pending: "En attente", succeeded: "Effectué", failed: "Échoué" };
export const refundReasonLabel: Record<string, string> = {
  requested_by_customer: "Demande de la famille",
  duplicate: "Paiement en double",
  service_issue: "Problème de service",
  other: "Autre",
};

export const ledgerKindLabel: Record<string, string> = {
  purchase: "Achat",
  reserve: "Réservation",
  release: "Libération",
  debit: "Débit (cours validé)",
  refund_credit: "Crédits rendus",
  refund_money: "Remboursement",
  refund_reversal: "Remboursement annulé",
  adjust: "Ajustement",
  gift_card: "Carte cadeau utilisée",
  referral: "Parrainage récompensé",
  birthday: "Cadeau d'anniversaire",
};

export const incidentKindLabel: Record<string, string> = {
  technique: "Technique",
  comportement: "Comportement",
  absence_prof: "Professeur absent",
  autre: "Autre",
};
export const orientationStatusLabel: Record<string, string> = { new: "Nouvelle", in_progress: "En cours", closed: "Traitée" };
export const emailStatusLabel: Record<string, string> = { pending: "En attente", sending: "Envoi en cours", sent: "Envoyé", failed: "Échec" };

export const missingLabel: Record<string, string> = {
  profile: "Profil inexistant",
  display_name: "Nom affiché",
  headline: "Accroche (10 caractères min.)",
  bio: "Présentation (80 caractères min.)",
  subjects: "Matières",
  levels: "Années scolaires",
  region: "Région",
  experience_years: "Années d'expérience",
  experience: "Description de l'expérience (80 caractères min.)",
  certification_title: "Intitulé de la certification",
  certification_document: "Copie de la certification",
};

const stamp = new Intl.DateTimeFormat("fr-BE", {
  timeZone: "Europe/Brussels",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
/** « 09/12/2026 14:05 », heure de Bruxelles, avec l'année (listes administratives). */
export const formatStamp = (v: string | null | undefined) => (v ? stamp.format(new Date(v)) : "—");

const day = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "2-digit", month: "2-digit", year: "numeric" });
export const formatDay = (v: string | null | undefined) => (v ? day.format(new Date(v.length === 10 ? `${v}T12:00:00Z` : v)) : "—");

export const personName = (p: { first_name?: string | null; last_name?: string | null } | null | undefined) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ") || "—" : "—";
