# ALPHARAPID — VPS Deployment Kit

Ready-to-use files for hosting the entire ALPHARAPID stack on a single VPS at one domain (e.g. `alpharapid.com`).

## What's in this folder

| File | Purpose |
|---|---|
| `setup-vps.sh` | One-shot script to install Node.js, PostgreSQL, Nginx, PM2, Certbot, UFW, Fail2ban on a fresh Ubuntu 22.04/24.04 server |
| `deploy.sh` | Run this on the VPS to pull latest code, install deps, build, migrate DB, restart services |
| `nginx-alpharapid.conf` | Nginx server config — single domain, routes `/api` to Node, serves React build for everything else |
| `ecosystem.config.cjs` | PM2 process file — runs the API server with auto-restart, log rotation, memory cap |
| `.env.example` | Template for the production environment variables |
| `backup-db.sh` | Daily PostgreSQL backup script (use with cron) |

## High-level flow

```
1. Buy a VPS (Hostinger VPS / DigitalOcean / Contabo) → Ubuntu 22.04 or 24.04
2. Point your domain's A record → VPS IP
3. SSH in as root, run setup-vps.sh
4. git clone your repo into /var/www/alpharapid
5. cp deploy/.env.example .env, fill in the values
6. Run deploy/deploy.sh
7. Copy deploy/nginx-alpharapid.conf into /etc/nginx/sites-available/, enable it
8. Run certbot --nginx -d alpharapid.com -d www.alpharapid.com
9. Set up daily backups with cron (deploy/backup-db.sh)
10. Configure payment-gateway webhook URLs in admin panel
```

Detailed step-by-step in `STEP-BY-STEP.md`.

## URL layout (single domain)

| URL | Serves |
|---|---|
| `https://alpharapid.com/` | Marketing landing page (React) |
| `https://alpharapid.com/login`, `/dashboard`, `/billing`, etc. | User app (React, same SPA) |
| `https://alpharapid.com/admin` | Admin panel (React, same SPA) |
| `https://alpharapid.com/api/*` | Node.js API (proxied to localhost:3000) |
| `https://alpharapid.com/api/webhooks/*` | Payment gateway webhooks |
| `https://alpharapid.com/api/webhook/tradingview` | TradingView signal webhook |

## Webhook URLs to configure in admin → Payment Gateways

```
NOWPayments  →  https://alpharapid.com/api/webhooks/nowpayments
Stripe       →  https://alpharapid.com/api/webhooks/stripe
Razorpay     →  https://alpharapid.com/api/webhooks/razorpay
PayPal return →  https://alpharapid.com/api/billing/paypal/return
```

## Updating the app later

Just SSH in and run:
```bash
cd /var/www/alpharapid
./deploy/deploy.sh
```
This pulls latest code from git, rebuilds, runs DB migrations, and restarts the API with zero-downtime via PM2.
