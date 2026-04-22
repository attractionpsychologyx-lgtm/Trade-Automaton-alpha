#!/usr/bin/env bash
#
# ALPHARAPID — pull latest code, build, migrate DB, restart API.
# Run from the project root: ./deploy/deploy.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."
PROJECT_ROOT="$(pwd)"

# ---------------------------------------------------------------------------
# Load .env into THIS shell so every child process (drizzle-kit, vite, pnpm)
# sees DATABASE_URL, BASE_PATH, PORT, etc. Without this, db:push throws
# "DATABASE_URL not set" and `vite build` throws "BASE_PATH required".
# ---------------------------------------------------------------------------
if [ ! -f "${PROJECT_ROOT}/.env" ]; then
  echo "ERROR: ${PROJECT_ROOT}/.env not found. Run: cp deploy/.env.example .env" >&2
  exit 1
fi
set -a; . "${PROJECT_ROOT}/.env"; set +a

# Sanity-check the env vars the build/migrate steps actually need.
: "${DATABASE_URL:?DATABASE_URL must be set in .env}"
: "${BASE_PATH:?BASE_PATH must be set in .env (use '/' for a root-domain deploy)}"
: "${PORT:?PORT must be set in .env (e.g. 3000)}"
: "${SESSION_SECRET:?SESSION_SECRET must be set in .env}"

echo "==> Pulling latest code..."
git pull --ff-only || echo "(skipping git pull — repo not configured or no changes)"

echo "==> Installing dependencies (frozen lockfile)..."
pnpm install --frozen-lockfile

echo "==> Type-checking shared libraries..."
pnpm run typecheck:libs

echo "==> Building API server..."
pnpm --filter @workspace/api-server run build

echo "==> Building frontend (crypto-trader)..."
pnpm --filter @workspace/crypto-trader run build

echo "==> Running database migrations..."
pnpm --filter @workspace/db run push

echo "==> Publishing frontend build to /var/www/alpharapid-web..."
# Vite outputs to dist/public/ (see crypto-trader/vite.config.ts -> build.outDir).
# Copying dist/ alone would put assets one folder too deep and nginx would 404.
WEB_DIST="${PROJECT_ROOT}/artifacts/crypto-trader/dist/public"
if [ ! -f "${WEB_DIST}/index.html" ]; then
  echo "ERROR: frontend build missing — ${WEB_DIST}/index.html does not exist" >&2
  exit 1
fi
WEB_TARGET="/var/www/alpharapid-web"
sudo mkdir -p "${WEB_TARGET}"
sudo rsync -a --delete "${WEB_DIST}/" "${WEB_TARGET}/"
sudo chown -R www-data:www-data "${WEB_TARGET}"

echo "==> Restarting API server with PM2..."
if pm2 describe alpharapid-api >/dev/null 2>&1; then
  pm2 reload alpharapid-api --update-env
else
  pm2 start "${PROJECT_ROOT}/deploy/ecosystem.config.cjs"
  pm2 save
fi

echo "==> Reloading Nginx..."
sudo nginx -t && sudo systemctl reload nginx

echo ""
echo "✅ Deploy finished."
echo "   API status: $(pm2 jlist | python3 -c 'import sys,json;data=json.load(sys.stdin);print(next((p["pm2_env"]["status"] for p in data if p["name"]=="alpharapid-api"),"unknown"))' 2>/dev/null || echo 'check pm2 status')"
echo "   Tail logs : pm2 logs alpharapid-api"
