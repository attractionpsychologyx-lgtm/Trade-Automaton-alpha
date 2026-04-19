#!/usr/bin/env bash
#
# ALPHARAPID — VPS one-shot setup script.
# Run as root on a fresh Ubuntu 22.04 or 24.04 LTS server.
#
# Installs: Node.js 20, pnpm, PostgreSQL 15, Nginx, PM2, Certbot, UFW, Fail2ban.
# Creates: /var/www/alpharapid folder, postgres user + database.
#
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: must be run as root (use sudo)." >&2
  exit 1
fi

echo "==> Updating system packages..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y

echo "==> Installing base utilities..."
apt-get install -y curl wget git build-essential ca-certificates gnupg ufw fail2ban unzip software-properties-common

echo "==> Installing Node.js 20 via NodeSource..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "==> Installing pnpm globally..."
npm install -g pnpm@10 pm2

echo "==> Installing PostgreSQL 15..."
# Add the PostgreSQL APT repo (more reliable than the Ubuntu default)
install -d /usr/share/postgresql-common/pgdg
curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc \
  -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc
. /etc/os-release
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt ${VERSION_CODENAME}-pgdg main" \
  > /etc/apt/sources.list.d/pgdg.list
apt-get update -y
apt-get install -y postgresql-15 postgresql-contrib-15

systemctl enable --now postgresql

echo "==> Installing Nginx + Certbot..."
apt-get install -y nginx certbot python3-certbot-nginx

systemctl enable --now nginx

echo "==> Configuring UFW firewall..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "==> Configuring Fail2ban..."
systemctl enable --now fail2ban

echo "==> Creating PostgreSQL database and user for ALPHARAPID..."
DB_NAME="alpharapid"
DB_USER="alpharapid_user"
DB_PASS="$(openssl rand -hex 24)"

sudo -u postgres psql <<SQL
DO \$\$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
      CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASS}';
   END IF;
END
\$\$;

SELECT 'CREATE DATABASE ${DB_NAME} OWNER ${DB_USER}'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${DB_NAME}')\gexec

GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};
ALTER DATABASE ${DB_NAME} OWNER TO ${DB_USER};
SQL

echo "==> Creating /var/www/alpharapid..."
mkdir -p /var/www/alpharapid
chown -R "$SUDO_USER":"$SUDO_USER" /var/www/alpharapid 2>/dev/null || true

echo "==> Installing PM2 log rotation..."
pm2 install pm2-logrotate || true
pm2 set pm2-logrotate:max_size 50M
pm2 set pm2-logrotate:retain 10
pm2 set pm2-logrotate:compress true

cat <<EOF

============================================================
 ALPHARAPID setup complete!
============================================================

 PostgreSQL database created:
   Database : ${DB_NAME}
   User     : ${DB_USER}
   Password : ${DB_PASS}

   ⚠️  COPY THIS PASSWORD NOW. It will not be shown again.

 Your DATABASE_URL for .env:
   postgresql://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}

 Next steps:
   1. cd /var/www
   2. git clone <your-repo> alpharapid
   3. cd alpharapid
   4. cp deploy/.env.example .env  &&  nano .env   (fill in values)
   5. ./deploy/deploy.sh
   6. Copy deploy/nginx-alpharapid.conf to /etc/nginx/sites-available/
   7. certbot --nginx -d alpharapid.com -d www.alpharapid.com

 See deploy/STEP-BY-STEP.md for full instructions.
============================================================
EOF
