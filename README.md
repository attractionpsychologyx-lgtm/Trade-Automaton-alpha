# ALPHARAPID

Production-grade SaaS platform for automated crypto trading. Users register, connect exchange API keys (Delta Exchange India/Global, Binance USD-M Futures), subscribe to algorithmic strategies, and let ALPHARAPID execute trades automatically via TradingView webhooks.

- **Backend**: Node.js 20+, Express 5, PostgreSQL, Drizzle ORM, AES-256-GCM key encryption, session auth (bcrypt), Pino logging.
- **Frontend**: React 18 + Vite, TanStack Query, Wouter, Tailwind CSS, Recharts.
- **Monorepo**: pnpm workspaces.

---

## Project structure

```
.
├── artifacts/
│   ├── api-server/        # Express REST API (port 8080)
│   └── crypto-trader/     # React frontend (Vite SPA)
├── lib/
│   ├── api-spec/          # OpenAPI contract
│   ├── api-zod/           # Generated Zod schemas
│   ├── api-client-react/  # Generated React Query client
│   └── db/                # Drizzle schema + migrations
├── deploy/                # VPS deployment kit (PM2, Nginx, setup scripts)
├── Dockerfile             # Single-container build (for Coolify / Docker)
├── .env.example           # Copy to .env and fill in
└── README.md
```

---

## Local development

### Prerequisites

- Node.js **20+** (24 recommended)
- pnpm **10+** (`npm install -g pnpm@10`)
- PostgreSQL **14+** running locally (or any reachable Postgres URL)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set DATABASE_URL, SESSION_SECRET, RESEND_API_KEY, PUBLIC_URL

# 3. Push the schema to your database
pnpm run db:push

# 4. Run API + frontend together (dev mode)
pnpm run dev
```

The API listens on `http://localhost:8080` and Vite proxies frontend requests to it automatically.

### Useful scripts

| Command | What it does |
|---|---|
| `pnpm run dev` | Run API + frontend together (parallel) |
| `pnpm run dev:api` | API only |
| `pnpm run dev:web` | Frontend only |
| `pnpm run build` | Type-check libs + build all packages |
| `pnpm run start` | Start the production API server (after `build`) |
| `pnpm run db:push` | Sync Drizzle schema to the database |
| `pnpm run db:push:force` | Force-push schema (use with care) |
| `pnpm run typecheck` | Type-check the whole monorepo |

---

## Deploying with Coolify (recommended)

Coolify can deploy directly from your GitHub repository using the included `Dockerfile`.

### 1. Push code to GitHub

```bash
git add -A
git commit -m "Initial deploy"
git push origin main
```

### 2. Create a PostgreSQL database in Coolify

In Coolify → **Databases** → **New Database** → **PostgreSQL**.  
Note the connection string — you'll need it as `DATABASE_URL`.

### 3. Create the application in Coolify

1. Coolify → **New Resource** → **Application** → **GitHub** → select your repo.
2. **Build pack**: Dockerfile (Coolify will detect the `Dockerfile` automatically).
3. **Port**: `8080` (or whatever you set `PORT` to).
4. **Domains**: add your domain (e.g. `alpharapid.com`).

### 4. Set environment variables in Coolify

In your Coolify application → **Environment Variables**, add:

| Variable | Example value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | |
| `PORT` | `8080` | Must match the exposed port |
| `DATABASE_URL` | `postgresql://user:pass@host:5432/db` | From the Coolify DB you created |
| `SESSION_SECRET` | `<64-char random hex>` | `openssl rand -hex 32` |
| `RESEND_API_KEY` | `re_xxxxxxxxxxxx` | From resend.com |
| `PUBLIC_URL` | `https://alpharapid.com` | No trailing slash |
| `LOG_LEVEL` | `info` | Optional |
| `ADMIN_EMAIL` | `you@example.com` | Optional — grants admin on first login |

> **Important:** Do not change `SESSION_SECRET` after users have saved API keys — their exchange credentials are encrypted with this value.

### 5. Run the database migration

After the first deploy, open the Coolify **Terminal** for your app and run:

```bash
pnpm run db:push
```

Or run it as a **Post-deploy command** in Coolify settings.

### 6. Deploy

Click **Deploy** in Coolify. The build process:
1. Installs all pnpm workspace dependencies
2. Builds the React frontend
3. Builds the Express API server (TypeScript → bundled ESM)
4. Copies the frontend build into the API server's `dist/public/` directory
5. Runs `node --enable-source-maps artifacts/api-server/dist/index.mjs`

In production, Express serves the React app for all non-API routes and handles `/api/*` itself — no separate Nginx needed.

---

## VPS deployment (Ubuntu 22.04 / 24.04 — alternative)

A complete VPS deployment kit lives in **`deploy/`** using Nginx + PM2:

| File | Purpose |
|---|---|
| `deploy/setup-vps.sh` | One-shot installer: Node 20, PostgreSQL 15, Nginx, PM2, Certbot, UFW |
| `deploy/deploy.sh` | Pull latest code, install, build, migrate, restart PM2, reload Nginx |
| `deploy/ecosystem.config.cjs` | PM2 process file for the API server |
| `deploy/nginx-alpharapid.conf` | Routes `/api/*` to Node, static files for everything else |
| `deploy/backup-db.sh` | Daily Postgres backup (add to cron) |
| `deploy/STEP-BY-STEP.md` | Full walkthrough from blank VPS to live HTTPS |

### Quick VPS deploy

```bash
# On a fresh Ubuntu VPS:
bash deploy/setup-vps.sh

# Clone repo into /var/www/alpharapid, then:
cp .env.example .env && nano .env
bash deploy/deploy.sh

# Enable Nginx + SSL:
sudo cp deploy/nginx-alpharapid.conf /etc/nginx/sites-available/alpharapid
sudo ln -sf /etc/nginx/sites-available/alpharapid /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d alpharapid.com -d www.alpharapid.com
```

---

## Environment variables

Copy `.env.example` → `.env` and set:

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | yes | `development` or `production` |
| `PORT` | yes | API port — default `8080` |
| `PUBLIC_URL` | yes (prod) | Public site URL, no trailing slash — used in email links & invoices |
| `DATABASE_URL` | yes | `postgresql://user:pass@host:5432/dbname` |
| `SESSION_SECRET` | yes | 32+ char random hex — also the AES-256 key for exchange API credentials. **Never change after first user.** |
| `RESEND_API_KEY` | yes | Transactional email via resend.com |
| `WEBHOOK_SECRET` | optional | Shared secret for `/api/webhook/tradingview`. Defaults to per-strategy URL secrets. |
| `ADMIN_EMAIL` | optional | Email granted admin role on first login |
| `LOG_LEVEL` | optional | `info`, `debug`, `warn`, `error` |

> Payment-gateway keys (Razorpay, NOWPayments, Stripe, PayPal) are stored in the **database** and configured from the in-app admin panel — not in environment variables.

---

## Architecture notes

- All `/api/*` requests → Express router
- Everything else (in production) → React SPA (`index.html`)
- Exchange API keys are encrypted with AES-256-GCM; the encryption key is derived from `SESSION_SECRET`
- TradingView webhooks: `https://yourdomain.com/api/webhook/tradingview/:strategySlug`
- DB schema: `lib/db/src/schema/`
- API contract: `lib/api-spec/openapi.yaml`

---

## License

MIT
