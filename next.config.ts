import type { NextConfig } from "next";

const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321");
const isLocalSupabase = ["127.0.0.1", "localhost"].includes(supabaseUrl.hostname);
const isProduction = process.env.NODE_ENV === "production";

const permissionsPolicy = [
  "accelerometer=()",
  "autoplay=()",
  "browsing-topics=()",
  "camera=()",
  "display-capture=()",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "midi=()",
  "payment=()",
  "usb=()",
].join(", ");

const nextConfig: NextConfig = {
  // Le badge « N » de développement recouvrait la barre d'onglets mobile ; les erreurs restent affichées.
  devIndicators: false,
  // L'application est majoritairement authentifiée : rendu dynamique classique.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [70, 75, 85],
    remotePatterns: [
      {
        protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: "/storage/v1/object/public/portraits/**",
      },
      {
        protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: "/storage/v1/object/public/couvertures/**",
      },
    ],
    // Uniquement pour le Supabase local en développement.
    dangerouslyAllowLocalIP: isLocalSupabase && process.env.NODE_ENV !== "production",
  },
  poweredByHeader: false,
  // Développement : le site local est aussi servi sur 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Justificatifs des professeurs et supports PDF : 8 Mo par fichier, plus la marge du multipart.
    serverActions: { bodySizeLimit: "9mb" },
  },
  async redirects() {
    return [
      { source: "/cours", destination: "/professeurs", permanent: true },
      { source: "/reserver/:path*", destination: "/professeurs", permanent: false },
    ];
  },
  // La Content-Security-Policy (avec nonce par requête) est posée par src/proxy.ts.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Le site ne s'affiche jamais dans un cadre (doublé par frame-ancestors 'none' dans la CSP).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // Le cours a lieu sur Teams (application externe) : aucune de ces fonctions n'est utilisée.
          { key: "Permissions-Policy", value: permissionsPolicy },
          // HTTPS obligatoire, en production seulement (ignoré par les navigateurs sur http://localhost).
          ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
        ],
      },
      {
        // Service worker de la web app : toujours la dernière version.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
