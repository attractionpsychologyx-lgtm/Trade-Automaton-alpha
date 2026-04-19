#!/usr/bin/env bash
#
# ALPHARAPID — daily PostgreSQL backup.
# Schedule via cron:   0 3 * * * /var/www/alpharapid/deploy/backup-db.sh
#
# Backups are written to /var/backups/alpharapid and rotated after 30 days.
# Loads DATABASE_URL from the project's .env file.
#
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/.env"
BACKUP_DIR="/var/backups/alpharapid"
RETENTION_DAYS=30

if [ ! -f "${ENV_FILE}" ]; then
  echo "ERROR: ${ENV_FILE} not found." >&2
  exit 1
fi

# shellcheck disable=SC1090
set -a; . "${ENV_FILE}"; set +a

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL not set in ${ENV_FILE}." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
TS="$(date +%F_%H-%M)"
OUT="${BACKUP_DIR}/alpharapid-${TS}.sql.gz"

echo "[$(date -Is)] Starting backup -> ${OUT}"
pg_dump --no-owner --no-acl --clean --if-exists "${DATABASE_URL}" | gzip -9 > "${OUT}"

# Verify file is non-empty
if [ ! -s "${OUT}" ]; then
  echo "ERROR: backup produced an empty file." >&2
  rm -f "${OUT}"
  exit 1
fi

SIZE="$(du -h "${OUT}" | cut -f1)"
echo "[$(date -Is)] Backup OK (${SIZE})"

# Rotate old backups
find "${BACKUP_DIR}" -type f -name 'alpharapid-*.sql.gz' -mtime +${RETENTION_DAYS} -print -delete

echo "[$(date -Is)] Done. Retention = ${RETENTION_DAYS} days."
