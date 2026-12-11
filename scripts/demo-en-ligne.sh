#!/usr/bin/env bash
# Met à jour la démonstration en ligne (Vercel + Supabase hébergé) avec le code
# de cette machine : migrations de la base, puis publication du site.
# Prérequis : `npx supabase login`, `npx vercel login`, et le fichier
# .env.demo.local (jamais commité) qui contient DEMO_PROJECT_REF.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! -f .env.demo.local ]]; then
  echo "Fichier .env.demo.local introuvable : la démo en ligne n'est pas configurée sur cette machine." >&2
  exit 1
fi
DEMO_PROJECT_REF=$(grep '^DEMO_PROJECT_REF=' .env.demo.local | cut -d= -f2-)
DEMO_SITE_URL=$(grep '^DEMO_SITE_URL=' .env.demo.local | cut -d= -f2-)

echo "→ Base de la démo : nouvelles migrations"
npx supabase db push --remote="$DEMO_PROJECT_REF" --yes

echo "→ Site de la démo : publication sur Vercel"
npx --yes vercel@latest deploy --prod --yes >/dev/null

echo "✓ Démo à jour : $DEMO_SITE_URL"
