# ============================================================================
# ALPHARAPID — Single-container production image
# ============================================================================
# Builds the React frontend + Express API into one container.
# In production, Express serves the built frontend as static files as well as
# handling all /api/* routes.
#
# Build:  docker build -t alpharapid .
# Run:    docker run -p 8080:8080 --env-file .env alpharapid
# ============================================================================

FROM node:20-alpine AS base

# Install pnpm globally
RUN npm install -g pnpm@10

WORKDIR /app

# ── 1. Install all dependencies ────────────────────────────────────────────
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json tsconfig.json ./
COPY lib/ ./lib/
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY artifacts/crypto-trader/package.json ./artifacts/crypto-trader/
COPY artifacts/mockup-sandbox/package.json ./artifacts/mockup-sandbox/

# Use frozen lockfile for reproducible builds; ignore minimum-release-age in CI
RUN pnpm install --frozen-lockfile

# ── 2. Copy source ────────────────────────────────────────────────────────
COPY artifacts/ ./artifacts/
COPY scripts/ ./scripts/

# ── 3. Build shared TypeScript libs ──────────────────────────────────────
RUN pnpm run typecheck:libs

# ── 4. Build React frontend ──────────────────────────────────────────────
# PORT is required by vite.config.ts for config validation; it is not used in
# the build output. BASE_PATH=/ for single-domain production deployment.
ENV PORT=3000
ENV BASE_PATH=/
RUN pnpm --filter @workspace/crypto-trader run build

# ── 5. Build Express API server ───────────────────────────────────────────
RUN pnpm --filter @workspace/api-server run build

# ── 6. Copy frontend build into api-server dist/public ────────────────────
# Express serves this directory as static files in production.
RUN cp -r artifacts/crypto-trader/dist/. artifacts/api-server/dist/public/

# ── 7. Prune dev dependencies ─────────────────────────────────────────────
RUN pnpm prune --prod --no-optional 2>/dev/null || true

# ── Production image ──────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

# Copy only what the runtime needs
COPY --from=base /app/artifacts/api-server/dist/ ./artifacts/api-server/dist/
COPY --from=base /app/node_modules/ ./node_modules/
COPY --from=base /app/artifacts/api-server/node_modules/ ./artifacts/api-server/node_modules/
COPY --from=base /app/lib/ ./lib/

# Make PORT configurable at runtime (Coolify / Docker will inject this)
ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

# Run the API server (which also serves the frontend in production)
CMD ["node", "--enable-source-maps", "artifacts/api-server/dist/index.mjs"]
