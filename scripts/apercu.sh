#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Aperçu temporaire (iPhone, ami, test) : npm run apercu
#
# Ouvre deux tunnels Cloudflare rapides vers ce Mac (le site et la base
# Supabase locale), compile la version de production avec ces adresses et
# affiche le lien https://….trycloudflare.com à partager.
#
# - Données de démonstration uniquement : la base locale devient joignable
#   par internet tant que l'aperçu tourne. N'y mettez aucune vraie donnée.
# - Le lien change à chaque lancement et s'arrête avec Ctrl+C (ou si le Mac
#   se met en veille).
# - Prérequis : cloudflared (brew install cloudflared), Supabase local démarré
#   (npm run setup) et DEMO_MODE=true dans .env.local.
# ---------------------------------------------------------------------------
set -eo pipefail
cd "$(dirname "$0")/.."

PORT="${APERCU_PORT:-3001}"
LOGS="$(mktemp -d -t elevea-apercu)"
PIDS=()

cleanup() {
  [ ${#PIDS[@]} -gt 0 ] && kill "${PIDS[@]}" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM

fail() { echo "✗ $*" >&2; exit 1; }

command -v cloudflared >/dev/null || fail "cloudflared manque : brew install cloudflared"
grep -q '^DEMO_MODE=true' .env.local 2>/dev/null || fail "DEMO_MODE=true doit figurer dans .env.local (aperçu en données de démo uniquement)"
curl -s -o /dev/null http://127.0.0.1:54321/ || fail "Supabase local ne répond pas : lancez npx supabase start"
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then fail "Le port $PORT est déjà utilisé (APERCU_PORT=3002 npm run apercu pour en changer)"; fi

wait_url() { # journal d'un tunnel -> adresse publique
  for _ in $(seq 1 90); do
    url=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$1" | head -1 || true)
    [ -n "$url" ] && { echo "$url"; return 0; }
    sleep 0.5
  done
  return 1
}

wait_ok() { # adresse -> attend une réponse HTTP (le nom du tunnel met parfois quelques secondes à exister)
  for _ in $(seq 1 60); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "$1" || true)
    case "$code" in 000|502|503|530) sleep 1 ;; *) return 0 ;; esac
  done
  return 1
}

echo "→ Ouverture des tunnels…"
cloudflared --no-autoupdate tunnel --url http://127.0.0.1:54321 >"$LOGS/tunnel-base.log" 2>&1 &
PIDS+=($!)
cloudflared --no-autoupdate tunnel --url "http://127.0.0.1:$PORT" >"$LOGS/tunnel-site.log" 2>&1 &
PIDS+=($!)
BASE=$(wait_url "$LOGS/tunnel-base.log") || fail "Le tunnel de la base ne démarre pas (voir $LOGS/tunnel-base.log)"
SITE=$(wait_url "$LOGS/tunnel-site.log") || fail "Le tunnel du site ne démarre pas (voir $LOGS/tunnel-site.log)"
wait_ok "$BASE/storage/v1/version" || fail "La base n'est pas joignable par $BASE"

export NEXT_PUBLIC_SITE_URL="$SITE" NEXT_PUBLIC_SUPABASE_URL="$BASE"

echo "→ Compilation de la version rapide (1 à 2 minutes)…"
npx next build >"$LOGS/build.log" 2>&1 || { tail -40 "$LOGS/build.log"; fail "La compilation a échoué"; }

npx next start -p "$PORT" >"$LOGS/serveur.log" 2>&1 &
PIDS+=($!)
SERVER=$!
wait_ok "http://127.0.0.1:$PORT/" || fail "Le serveur ne démarre pas (voir $LOGS/serveur.log)"
wait_ok "$SITE/" || fail "Le lien public ne répond pas encore (voir $LOGS/tunnel-site.log)"

cat <<MSG

  ✓ Aperçu en ligne : $SITE

    Sur iPhone : ouvrez le lien dans Safari, puis Partager → « Sur l'écran d'accueil ».
    Comptes de démonstration : $SITE/demo
    Le lien change à chaque lancement. Ctrl+C pour tout arrêter.
    Journaux : $LOGS

MSG

wait "$SERVER"
