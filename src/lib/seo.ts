import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { siteUrl } from "@/lib/env";
import type { PublicTeacher, Reference } from "@/lib/catalog";
import type { JsonLdData } from "@/components/seo/JsonLd";

/** Image de partage générée par src/app/opengraph-image.tsx. */
export const defaultShareImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${brand.name} : soutien scolaire en ligne, un professeur et quatre élèves`,
};

type ShareImage = { url: string; width?: number; height?: number; alt?: string };

/**
 * Métadonnées d'une page publique : titre, description, URL canonique,
 * Open Graph et carte Twitter.
 *
 * Next.js fusionne `openGraph` et `twitter` de façon superficielle : une page
 * qui définit `openGraph` sans `images` perd l'image du segment racine. Les
 * images sont donc toujours renseignées ici.
 */
export function pageMetadata({
  title,
  description,
  path,
  shareTitle,
  images = [defaultShareImage],
  type = "website",
}: {
  /** Titre de l'onglet (le gabarit « %s · Elevea » s'applique, sauf `absolute`). */
  title: string | { absolute: string };
  description: string;
  /** Chemin canonique, relatif à metadataBase. */
  path: string;
  /** Titre du partage, sans le nom du site (affiché à part par og:site_name). */
  shareTitle?: string;
  images?: ShareImage[];
  type?: "website" | "profile";
}): Metadata {
  const social = shareTitle ?? (typeof title === "string" ? title : title.absolute);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type, locale: "fr_BE", siteName: brand.name, url: path, title: social, description, images },
    twitter: { card: "summary_large_image", title: social, description, images },
  };
}

/** Espaces privés : jamais indexés, liens non suivis. */
export const privateMetadata: Metadata = { robots: { index: false, follow: false } };

/** Coupe une description à ~160 caractères, sur une limite de mot. */
function clip(text: string, max = 160): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 0) || cut.length).replace(/[\s,;:.–—-]+$/, "")}…`;
}

function joinFr(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

/** Matières ouvertes d'un professeur, en minuscules et sans doublon (primaire et secondaire confondus). */
export function teacherSubjectNames(t: PublicTeacher, ref: Reference): string[] {
  const names = t.subjectIds
    .map((id) => ref.subjectById.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s && s.isOpen))
    .map((s) => s.nameFr || s.name.toLocaleLowerCase("fr-BE"));
  return [...new Set(names)];
}

function teacherLevelSpan(t: PublicTeacher, ref: Reference): string {
  const levels = t.levelIds
    .map((id) => ref.levelById.get(id))
    .filter((l): l is NonNullable<typeof l> => Boolean(l))
    .sort((a, b) => ref.levels.indexOf(a) - ref.levels.indexOf(b));
  if (!levels.length) return "";
  if (levels.length === 1) return `en ${levels[0]!.label}`;
  return `de la ${levels[0]!.label} à la ${levels[levels.length - 1]!.label}`;
}

/** Titre et description d'une fiche professeur, à partir des données publiées (sans note ni avis). */
export function teacherMetadata(t: PublicTeacher, ref: Reference, portrait: string | null): Metadata {
  const subjects = teacherSubjectNames(t, ref);
  const shown = subjects.length > 3 ? [...subjects.slice(0, 2), "autres matières"] : subjects;
  const title = shown.length ? `Cours de ${joinFr(shown)} avec ${t.displayName}` : `${t.displayName}, cours en ligne en groupe de 4`;
  const span = teacherLevelSpan(t, ref);
  const description = clip(
    `${t.headline.replace(/[.\s]+$/, "")}. Cours de ${ref.settings.courseMinutes} minutes sur Teams en groupe de ${ref.settings.groupSize}${span ? `, ${span}` : ""}.`,
  );
  return pageMetadata({
    title,
    description,
    path: `/professeurs/${t.slug}`,
    type: "profile",
    images: portrait ? [{ url: portrait, alt: t.portraitAlt ?? `Portrait de ${t.displayName}` }] : undefined,
  });
}

/**
 * Fiche professeur en JSON-LD : la personne et le fil d'Ariane.
 * Volontairement sans note ni avis (pas d'aggregateRating ni de review).
 */
export function teacherJsonLd(t: PublicTeacher, ref: Reference, portrait: string | null): JsonLdData {
  const url = `${siteUrl}/professeurs/${t.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${url}#professeur`,
        name: t.displayName,
        url,
        description: t.headline,
        ...(portrait ? { image: portrait } : {}),
        knowsAbout: teacherSubjectNames(t, ref),
        ...(t.certificationVerified && t.certificationTitle
          ? {
              hasCredential: {
                "@type": "EducationalOccupationalCredential",
                name: t.certificationTitle,
                credentialCategory: "Certification pédagogique",
                ...(t.certificationIssuer ? { recognizedBy: { "@type": "Organization", name: t.certificationIssuer } } : {}),
              },
            }
          : {}),
        affiliation: { "@id": `${siteUrl}/#organisation` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Professeurs", item: `${siteUrl}/professeurs` },
          { "@type": "ListItem", position: 3, name: t.displayName, item: url },
        ],
      },
    ],
  };
}
