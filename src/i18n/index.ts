import { frBE, type Messages } from "./fr-BE";

/** Langue du site. Prévu pour accueillir nl-BE plus tard. */
export const siteLocales = { "fr-BE": frBE } satisfies Record<string, Messages>;
export type SiteLocale = keyof typeof siteLocales;

export const m: Messages = siteLocales["fr-BE"];
