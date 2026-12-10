/**
 * Configuration unique de la marque : nom, logo, domaine, contact, métadonnées.
 */
export const brand = {
  name: "Elevea",
  /** Fichiers du logo dans /public/brand (2000 × 617 px, fond transparent). */
  logo: {
    /** « el » en dégradé + « evea » noir : fonds clairs. */
    color: "/brand/elevea-couleur.png",
    /** « el » en dégradé + « evea » blanc : fonds sombres. */
    onDark: "/brand/elevea-couleur-fond-sombre.png",
    width: 2000,
    height: 617,
  },
  /** Domaine à confirmer avant publication. */
  domain: "elevea.be",
  contactEmail: "bonjour@elevea.test",
  tagline: "Un prof, quatre élèves, deux heures qui comptent.",
  description:
    "Soutien scolaire en ligne en Belgique, de la 1re primaire à la 6e secondaire, en français ou en néerlandais : des cours de 120 minutes en groupe de 4 avec des professeurs certifiés, réservés avec des crédits.",
  locale: "fr-BE",
  timezone: "Europe/Brussels",
  /**
   * Portrait éditorial de l'accueil. Laisser `null` tant qu'aucune photo
   * autorisée n'est disponible : le tableau devient alors le visuel principal.
   * Exemple : { src: "/images/accueil-portrait.jpg", alt: "…", credit: "…" }
   */
  heroPortrait: null as null | { src: string; alt: string; credit: string },
  /** Informations légales à compléter par l'opérateur avant publication. */
  operator: {
    legalName: "[Raison sociale à compléter]",
    companyNumber: "[Numéro BCE à compléter]",
    vatNumber: "[Numéro de TVA à compléter]",
    address: "[Adresse du siège à compléter]",
    privacyContact: "[Adresse de contact vie privée à compléter]",
  },
} as const;

export type Brand = typeof brand;
