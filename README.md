# ALPHARAPID

Production-grade SaaS platform for automated crypto trading. Multi-exchange algorithmic trading using proprietary in-house algorithms. Users register, connect API keys for major exchanges (up to 3 accounts), subscribe each account to a strategy, and let ALPHARAPID's algos trade automatically.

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
├── scripts/
├── .env.example           # Copy to .env and fill in
├── package.json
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
# edit .env — set DATABASE_URL, SESSION_SECRET, RESEND_API_KEY

# 3. Push the schema to your database
pnpm run db:push

# 4. Run both API + frontend in dev mode
pnpm run dev
```

The API listens on `http://localhost:8080` and the frontend on the port printed by Vite (usually 5173). Open the frontend URL in your browser.

### Useful scripts

| Command | What it does |
|---|---|
| `pnpm run dev` | Run API + frontend together (parallel) |
| `pnpm run dev:api` | API only |
| `pnpm run dev:web` | Frontend only |
| `pnpm run build` | Type-check libs + build all packages |
| `pnpm run start` | Start the **production** API server (after `build`) |
| `pnpm run db:push` | Sync Drizzle schema to the database |
| `pnpm run db:push:force` | Force-push schema (use with care) |
| `pnpm run typecheck` | Type-check the whole monorepo |

---

## Production build

```bash
pnpm install --frozen-lockfile
pnpm run db:push
pnpm run build
pnpm run start         # serves the API on $PORT (default 8080)
```

The frontend build is emitted to `artifacts/crypto-trader/dist/` — serve it with any static file server (Nginx in the supplied deploy kit).

---

## VPS deployment (Ubuntu 22.04 / 24.04)

A complete, single-domain VPS deployment kit lives in **`deploy/`**:

| File | Purpose |
|---|---|
| `deploy/setup-vps.sh` | One-shot installer: Node 20, PostgreSQL 15, Nginx, PM2, Certbot, UFW, Fail2ban |
| `deploy/deploy.sh` | Pulls latest code, installs, builds, migrates, restarts PM2, reloads Nginx |
| `deploy/ecosystem.config.cjs` | PM2 process file for the API server |
| `deploy/nginx-alpharapid.conf` | Nginx config — `/api/*` → Node, everything else → React build |
| `deploy/backup-db.sh` | Daily Postgres backup (use with cron) |
| `deploy/STEP-BY-STEP.md` | Full walkthrough from blank VPS to a live HTTPS site |

### Quick deploy

```bash
# On a fresh Ubuntu VPS, as root:
ssh root@your-vps-ip
bash deploy/setup-vps.sh

# Clone the repo into /var/www/alpharapid, then:
cd /var/www/alpharapid
cp .env.example .env && nano .env       # fill in real values
bash deploy/deploy.sh                   # build + migrate + start

# Enable Nginx site + SSL:
sudo cp deploy/nginx-alpharapid.conf /etc/nginx/sites-available/alpharapid
sudo ln -sf /etc/nginx/sites-available/alpharapid /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d alpharapid.com -d www.alpharapid.com
```

See **[deploy/STEP-BY-STEP.md](deploy/STEP-BY-STEP.md)** for the full guide.

---

## Environment variables

Copy `.env.example` → `.env` and set:

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | yes | `development` or `production` |
| `PORT` | yes | API port (default `8080`) |
| `DATABASE_URL` | yes | `postgresql://user:pass@host:5432/dbname` |
| `SESSION_SECRET` | yes | 32+ char random hex — also used as the AES-256 key for encrypted exchange credentials. **Do not change after users have saved API keys.** Generate with `openssl rand -hex 32`. |
| `RESEND_API_KEY` | yes | API key for transactional email (resend.com) |
| `WEBHOOK_SECRET` | optional | Secret for `/api/webhook/tradingview`. Falls back to `SESSION_SECRET` if unset. |
| `ADMIN_EMAIL` | optional | Bootstrap email granted admin role on first login |
| `PUBLIC_URL` | prod | Public site URL (no trailing slash), used in email links |
| `LOG_LEVEL` | optional | Pino log level — `info`, `debug`, `warn`, `error` |

Payment-gateway keys (NOWPayments, Stripe, PayPal, Razorpay) are **stored in the database** and managed from the in-app admin panel — not here.

---

## Tech support

- API contract: `lib/api-spec/openapi.yaml`
- DB schema: `lib/db/src/schema/`
- Webhook URL: `https://<your-domain>/api/webhook/tradingview` with header `x-webhook-secret: <SESSION_SECRET>`
- Logs in production: `pm2 logs alpharapid-api`

## License

MIT
