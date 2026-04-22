# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Production-grade crypto trading SaaS platform built on Express + React + PostgreSQL.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite, TanStack Query, Wouter, Tailwind CSS
- **Auth**: Session-based with bcrypt (express-session + connect-pg-simple)
- **Encryption**: AES-256-GCM for Delta Exchange API keys

## Project: CryptoTrader Platform

### Artifacts
- **api-server** (`/api/*`) — Express REST API, port 3000
- **crypto-trader** (`/`) — React frontend (Vite), dark theme with cyan accent

### Key Features
1. **Auth** — Register/login with session cookies, bcrypt passwords
2. **API Keys** — Save/verify Delta Exchange API keys (AES-256 encrypted at rest)
3. **Subscriptions** — Basic/Pro/Enterprise plans (simulated, no Stripe)
4. **Trading Algorithms** — Momentum, Mean Reversion, Breakout, Scalping
5. **TradingView Webhooks** — POST `/api/webhook/tradingview` with WEBHOOK_SECRET validation
6. **Trade Logs** — Per-user trade history with status/PnL
7. **Webhook Logs** — Incoming webhook payload log
8. **Dashboard** — Stats, webhook URL, recent activity feed
9. **Real-time Trade Notifications** — SSE-based push notifications when webhooks fire; toast shown via Sonner with strategy name, symbol, action, and status
10. **Mid-trade Safety Gate** — When a user subscribes to a strategy that already has an open position, the subscription is flagged `pendingEntry=true` and skipped by the webhook dispatcher. User clicks "Start now" in the UI (with warning) to clear the flag. Subscribe and webhook serialize on `strategies` row `FOR UPDATE` to avoid races.
11. **Entry/Exit Detection** — Raw webhook action token is inspected before normalisation: tokens matching `exit/close/to_close/tp/sl/stop_loss/take_profit` → `exit` intent; tokens matching `enter/to_open/open` → `entry`. Plain `buy`/`sell` is unknown. Exit signals are dispatched to the exchange with `reduce_only=true` so they can never accidentally open an opposite-side position. Strategies expose `hasOpenPosition` for the UI.
12. **Max-trade-duration Watchdog** — Per-strategy admin field `maxTradeDurationMinutes` (nullable). A periodic 60s tick scans for strategies with `hasOpenPosition=true` AND `lastSignalAt` older than the limit, then force-flats every subscribed account with reduce-only opposite-direction orders, logs a synthetic webhook entry, and notifies users. Filter intentionally ignores subscription expiry — users still get exits even if their plan lapsed mid-trade. Known gap: server crash between `hasOpenPosition=false` commit and per-account dispatch can leave exchange positions open (acknowledged tech debt; needs durable outbox).

### Webhook Setup
- URL: `https://<domain>/api/webhook/tradingview`
- Header: `x-webhook-secret: <SESSION_SECRET env var>`
- Payload: `{ "symbol": "BTCUSDT", "action": "buy"|"sell", "quantity": 1 }`

### Database Schema
- `users` — id, name, email, password_hash, is_subscribed, plan, trading_enabled, selected_algorithm, webhook_url
- `api_keys` — id, user_id, exchange, encrypted_key, encrypted_secret, is_verified
- `trade_logs` — id, user_id, symbol, action, quantity, price, status, error, created_at
- `webhook_logs` — id, user_id, payload, processed_count, created_at

### Important Files
- `lib/api-spec/openapi.yaml` — API contract (20+ endpoints)
- `lib/db/src/schema/` — Drizzle schema files
- `lib/api-client-react/src/custom-fetch.ts` — Fetch with `credentials: include` for session auth
- `artifacts/api-server/src/app.ts` — Express app with middleware + routes
- `artifacts/api-server/src/routes/` — auth, apiKeys, webhook, trading, dashboard routes
- `artifacts/api-server/src/lib/crypto.ts` — AES-256-GCM encryption
- `artifacts/api-server/src/lib/deltaExchange.ts` — Delta Exchange API integration
- `artifacts/crypto-trader/src/` — React pages + auth context

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
