import type { Metadata, Viewport } from "next";
import { Figtree, Gabarito } from "next/font/google";
import "./globals.css";
import { brand } from "@/config/brand";
import { m } from "@/i18n";
import { demoMode, siteUrl } from "@/lib/env";
import { JsonLd, type JsonLdData } from "@/components/seo/JsonLd";
import { RegisterServiceWorker } from "@/components/site/RegisterServiceWorker";

// Texte : Figtree, net et chaleureux. Titres : Gabarito, rond et franc.
const figtree = Figtree({
  subsets: ["latin", "latin-ext"],
  variable: "--font-figtree",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial"],
});
const gabarito = Gabarito({
  subsets: ["latin", "latin-ext"],
  variable: "--font-gabarito",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Arial"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${brand.name} — soutien scolaire en ligne en petit groupe`,
    template: `%s · ${brand.name}`,
  },
  description: brand.description,
  applicationName: brand.name,
  // Écran d'accueil de l'iPhone : plein écran, titre court, barre d'état claire.
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // Image : src/app/opengraph-image.tsx. Les pages publiques passent par pageMetadata() (src/lib/seo.ts).
  openGraph: {
    type: "website",
    locale: "fr_BE",
    siteName: brand.name,
    title: `${brand.name} — ${brand.tagline}`,
    description: brand.description,
  },
  twitter: { card: "summary_large_image" },
  // Une instance de démonstration ne doit jamais être indexée.
  robots: demoMode ? { index: false, follow: false } : { index: true, follow: true },
};

/** Organisation et site, décrits une fois pour toutes les pages (schema.org). */
const organizationJsonLd: JsonLdData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${siteUrl}/#organisation`,
      name: brand.name,
      url: `${siteUrl}/`,
      logo: { "@type": "ImageObject", url: `${siteUrl}${brand.logo.color}`, width: brand.logo.width, height: brand.logo.height },
      description: brand.description,
      slogan: brand.tagline,
      areaServed: { "@type": "Country", name: "Belgique" },
      knowsLanguage: ["fr", "nl"],
      // Adresse de test (.test) : non publiée.
      ...(brand.contactEmail.endsWith(".test") ? {} : { email: brand.contactEmail }),
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#site`,
      url: `${siteUrl}/`,
      name: brand.name,
      inLanguage: brand.locale,
      publisher: { "@id": `${siteUrl}/#organisation` },
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  // Barre d'onglets mobile au-dessus de l'indicateur d'accueil de l'iPhone (env(safe-area-inset-bottom)).
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-BE" className={`${figtree.variable} ${gabarito.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <JsonLd data={organizationJsonLd} />
        <a href="#contenu" className="sr-only-focusable fixed top-2 left-2 z-50 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
          {m.nav.skipToContent}
        </a>
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
