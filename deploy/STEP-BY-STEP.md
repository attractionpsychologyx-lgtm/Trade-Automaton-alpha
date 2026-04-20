# ALPHARAPID — Step-by-Step VPS Deployment Guide

Target: A fresh **Ubuntu 22.04 or 24.04 LTS** VPS with a public IP.
Domain: `alpharapid.com` (replace with yours throughout).

---

## 1. Prepare your VPS

Buy any VPS with at least **2 GB RAM, 2 vCPU, 40 GB SSD** (Hostinger VPS Plan 2, DigitalOcean $12 droplet, Contabo VPS S, etc).

Choose **Ubuntu 22.04 LTS** or **Ubuntu 24.04 LTS** as the OS.

Note your VPS's public IP — you'll need it.

---

## 2. Point your domain to the VPS

In your domain registrar (Namecheap, GoDaddy, Hostinger Domains, etc.), set these DNS records:

| Type | Host | Value | TTL |
|---|---|---|---|
| A | `@` | `<your VPS IP>` | 300 |
| A | `www` | `<your VPS IP>` | 300 |

Wait 5–30 minutes for DNS to propagate. Test with: `ping alpharapid.com`

---

## 3. SSH into the server and run setup

```bash
ssh root@<your-vps-ip>
```

Upload the `deploy/setup-vps.sh` script (or paste it into a file), then:

```bash
chmod +x setup-vps.sh
./setup-vps.sh
```

This installs everything you need: Node 20, pnpm, PostgreSQL 15, Nginx, PM2, Certbot, UFW firewall, Fail2ban. Takes 3–5 minutes.

At the end, the script will:
- Create a PostgreSQL database called `alpharapid` and a user `alpharapid_user`
- **Print the random database password** — copy it!
- Create the `/var/www/alpharapid` folder

---

## 4. Clone your code

```bash
cd /var/www
git clone https://github.com/<your-username>/<your-repo>.git alpharapid
cd alpharapid
```

If your repo is private, set up SSH keys or use a personal access token.

---

## 5. Configure environment variables

```bash
cp deploy/.env.example .env
nano .env
```

Fill in:
- `DATABASE_URL` — paste from step 3 (format: `postgresql://alpharapid_user:PASSWORD@localhost:5432/alpharapid`)
- `SESSION_SECRET` — generate with: `openssl rand -hex 32`
- `RESEND_API_KEY` — get from your Resend account (https://resend.com)
- `PUBLIC_URL` — `https://alpharapid.com`
- `BASE_PATH` — keep as `/` (only change if you serve the app under a sub-path like `/app/`)
- `PORT` — keep as `8080` (must match the upstream port in `nginx-alpharapid.conf`)

Save with `Ctrl+O`, `Enter`, `Ctrl+X`.

---

## 6. Build and start the app

```bash
chmod +x deploy/deploy.sh
./deploy/deploy.sh
```

This installs all dependencies, builds the API, builds the React frontend, runs DB migrations, and starts the API under PM2.

Verify the API is up:
```bash
curl http://localhost:8080/api/plans
```

Should return JSON.

---

## 7. Configure Nginx

```bash
cp deploy/nginx-alpharapid.conf /etc/nginx/sites-available/alpharapid
ln -s /etc/nginx/sites-available/alpharapid /etc/nginx/sites-enabled/alpharapid
rm -f /etc/nginx/sites-enabled/default
nginx -t          # test config
systemctl reload nginx
```

If you used a different domain than `alpharapid.com`, edit the conf file first and replace all instances.

Test in your browser: `http://alpharapid.com` — you should see the marketing site.

---

## 8. Get free HTTPS with Let's Encrypt

```bash
certbot --nginx -d alpharapid.com -d www.alpharapid.com
```

Follow the prompts. Choose "redirect HTTP to HTTPS". Certbot edits the Nginx config automatically and sets up auto-renewal.

Test: `https://alpharapid.com` — should load with a green padlock.

---

## 9. Save PM2 so it survives reboots

```bash
pm2 save
pm2 startup systemd
# Run the command it prints
```

---

## 10. Set up daily database backups

```bash
mkdir -p /var/backups/alpharapid
chmod +x /var/www/alpharapid/deploy/backup-db.sh
crontab -e
```

Add this line at the bottom:
```
0 3 * * * /var/www/alpharapid/deploy/backup-db.sh >> /var/log/alpharapid-backup.log 2>&1
```

Backups will run nightly at 3 AM and keep the last 30 days.

---

## 11. Configure payment-gateway webhooks

Log into the admin panel at `https://alpharapid.com/admin` and for each enabled gateway, set the webhook URL:

| Gateway | Webhook URL |
|---|---|
| NOWPayments | `https://alpharapid.com/api/webhooks/nowpayments` |
| Stripe | `https://alpharapid.com/api/webhooks/stripe` |
| Razorpay | `https://alpharapid.com/api/webhooks/razorpay` |
| PayPal (return URL, not webhook) | `https://alpharapid.com/api/billing/paypal/return` |

Then go to each gateway's own dashboard (Stripe.com, Razorpay.com, etc.) and **register the same webhook URL** so the gateway actually sends events to your server.

---

## 12. (Optional) Set up uptime monitoring

Sign up free at https://uptimerobot.com and add a HTTPS monitor for `https://alpharapid.com` — gets you an email/SMS if the site goes down.

---

## You're live

Common commands you'll need going forward:

```bash
# View live API logs
pm2 logs alpharapid-api

# Restart after a code change
cd /var/www/alpharapid && ./deploy/deploy.sh

# Restart Nginx
systemctl reload nginx

# Check running services
pm2 status
systemctl status nginx postgresql

# Free disk space
df -h
```

---

## Troubleshooting

**Site shows "502 Bad Gateway"** → API isn't running. Check `pm2 status` and `pm2 logs alpharapid-api`.

**"Database connection failed" in API logs** → Check `DATABASE_URL` in `.env`, and that PostgreSQL is running: `systemctl status postgresql`.

**Webhooks not arriving** → Check the gateway dashboard for failed webhook attempts. Confirm the URL is HTTPS and reachable: `curl -X POST https://alpharapid.com/api/webhooks/stripe`.

**SSL cert expired** → Certbot auto-renews, but you can force: `certbot renew`.

**Out of memory** → Upgrade VPS to 4 GB RAM. Check usage with `free -h` and `pm2 monit`.
