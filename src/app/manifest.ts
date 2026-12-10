import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

/**
 * Web app : « Ajouter à l'écran d'accueil » sur iPhone et Android ouvre Elevea
 * en plein écran, sans barre du navigateur.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${brand.name} — soutien scolaire en petit groupe`,
    short_name: brand.name,
    description: brand.description,
    lang: "fr-BE",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Trouver un prof", url: "/professeurs", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Mon espace", url: "/connexion", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Guides et vidéos", url: "/boutique", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
