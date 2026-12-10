#!/usr/bin/env bash
# Installation locale : dépendances, Supabase local, .env.local, base + données de démo.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v supabase >/dev/null || { echo "Installez la CLI Supabase : https://supabase.com/docs/guides/cli"; exit 1; }
command -v docker >/dev/null || { echo "Docker est requis par Supabase local."; exit 1; }

npm install
supabase start

if [ ! -f .env.local ]; then
  eval "$(supabase status -o env | sed 's/^/export SB_/')"
  cat > .env.local <<ENV
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=${SB_API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${SB_PUBLISHABLE_KEY}
SUPABASE_SECRET_KEY=${SB_SECRET_KEY}
SUPABASE_DB_URL=${SB_DB_URL}
DEMO_MODE=true
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
SMTP_HOST=127.0.0.1
SMTP_PORT=54325
SMTP_USER=
SMTP_PASS=
EMAIL_FROM="Elevea <bonjour@elevea.test>"
CRON_SECRET=$(openssl rand -hex 24)
ENV
  echo ".env.local créé."
fi

npm run db:reset
echo
echo "Prêt. Lancez : npm run dev  puis ouvrez http://localhost:3000/demo"
