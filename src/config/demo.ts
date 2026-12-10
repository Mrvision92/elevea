/**
 * Comptes de démonstration (base locale uniquement).
 * Ces constantes ne servent que si DEMO_MODE=true ; le mode démo est refusé
 * sur une instance de production publique (voir src/lib/env.ts).
 */
export const DEMO_PASSWORDS = {
  admin: "Demo-Admin-2026",
  teacher: "Demo-Prof-2026",
  parent: "Demo-Parent-2026",
  student: "Demo-Eleve-2026",
} as const;

/** Jeton d'invitation élève connu, pour tester la création d'un compte élève. */
export const DEMO_INVITATION_TOKEN = "demo-invitation-hugo-martin-2026";

/** Carte cadeau de 12 crédits offerte par Sophie Martin, encore à utiliser (une seule fois). */
export const DEMO_GIFT_CODE = "CADO-ELEV-EA26";

/** Code de parrainage de Sophie Martin (lien : /p/MARTIN). */
export const DEMO_REFERRAL_CODE = "MARTIN";

export type DemoAccount = {
  role: "parent" | "student" | "teacher" | "admin";
  label: string;
  email: string;
  password: string;
  hint: string;
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "parent",
    label: "Sophie Martin — parent",
    email: "famille.martin@elevea.test",
    password: DEMO_PASSWORDS.parent,
    hint: "20 crédits achetés (1 crédit = 1 h), deux enfants (Léa, Hugo), un cours en direct. C'est l'anniversaire de Léa, une famille parrainée, une carte cadeau à offrir.",
  },
  {
    role: "student",
    label: "Léa — élève de 2e secondaire",
    email: "lea@elevea.test",
    password: DEMO_PASSWORDS.student,
    hint: "Peut chercher un prof, demander un créneau sur le solde familial et rejoindre son cours.",
  },
  {
    role: "teacher",
    label: "Claire D. — professeure de maths",
    email: "claire@elevea.test",
    password: DEMO_PASSWORDS.teacher,
    hint: "Un cours à 3/4 avec une demande en attente : l'accepter valide le cours.",
  },
  {
    role: "admin",
    label: "Équipe — administration",
    email: "admin@elevea.test",
    password: DEMO_PASSWORDS.admin,
    hint: "Une candidature à vérifier (Thomas L.), paiements, avis, courriels envoyés.",
  },
  {
    role: "parent",
    label: "Julie Lambert — parent sans crédit",
    email: "famille.lambert@elevea.test",
    password: DEMO_PASSWORDS.parent,
    hint: "Solde à zéro : pour tester l'achat de crédits.",
  },
  {
    role: "teacher",
    label: "Thomas L. — candidature en cours",
    email: "thomas@elevea.test",
    password: DEMO_PASSWORDS.teacher,
    hint: "Profil en attente de vérification par l'équipe.",
  },
];
