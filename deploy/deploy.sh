#!/usr/bin/env bash
#
# ALPHARAPID — pull latest code, build, migrate DB, restart API.
# Run from the project root: ./deploy/deploy.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."
PROJECT_ROOT="$(pwd)"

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
if pnpm --filter @workspace/db --if-present run db:push >/dev/null 2>&1; then
  pnpm --filter @workspace/db run db:push
else
  echo "(no db:push script found in @workspace/db — skipping)"
fi

echo "==> Publishing frontend build to /var/www/alpharapid-web..."
WEB_DIST="${PROJECT_ROOT}/artifacts/crypto-trader/dist"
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
