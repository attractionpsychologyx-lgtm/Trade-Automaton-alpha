import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, strategiesTable, userStrategiesTable, usersTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import {
  applyPerformanceOverrides,
  computeEquityCurve,
  computeShadowEquityCurve,
  computeShadowStrategyPerformance,
  computeStrategyPerformance,
  listRecentClosedTrades,
  listShadowRecentClosedTrades,
} from "../lib/performance";

const router: IRouter = Router();

type Scope = "mine" | "all";

/** Resolve the requested scope and verify the user is allowed to use it. */
async function resolveScope(req: Parameters<Parameters<IRouter["get"]>[1]>[0]): Promise<{
  scope: Scope;
  userId: number | undefined;
  isAdmin: boolean;
}> {
  const userId = req.session.userId!;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const isAdmin = !!user?.isAdmin;
  const requested = (req.query.scope as Scope | undefined) ?? "mine";
  // Non-admin users can only view their own data.
  const scope: Scope = requested === "all" && isAdmin ? "all" : "mine";
  return { scope, userId: scope === "mine" ? userId : undefined, isAdmin };
}

function parseStrategyId(raw: string): number | null {
  const id = Number.parseInt(raw, 10);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/** Summary card data for one strategy. */
router.get("/strategy-performance/:strategyId", requireAuth, async (req, res): Promise<void> => {
  const strategyId = parseStrategyId(req.params.strategyId);
  if (!strategyId) {
    res.status(400).json({ error: "Invalid strategyId" });
    return;
  }

  const [strategy] = await db.select().from(strategiesTable).where(eq(strategiesTable.id, strategyId)).limit(1);
  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  const { scope, userId } = await resolveScope(req);
  let computed = await computeStrategyPerformance({ strategyId, userId });
  let source: "live" | "signals" = "live";
  // Fall back to "shadow" performance computed from incoming signals when no
  // real subscriber trades exist yet — so the page shows the strategy's
  // theoretical P&L based on alert prices.
  if (computed.totalTrades === 0) {
    computed = await computeShadowStrategyPerformance(strategyId);
    if (computed.totalTrades > 0) source = "signals";
  }
  const summary = applyPerformanceOverrides(computed, strategy);

  res.json({
    scope,
    source,
    strategy: {
      id: strategy.id,
      name: strategy.name,
      slug: strategy.slug,
      tradingPair: strategy.tradingPair,
      timeframe: strategy.timeframe,
      isActive: strategy.isActive,
    },
    ...summary,
  });
});

/** Recent closed trades for the strategy table. */
router.get("/strategy-performance/:strategyId/trades", requireAuth, async (req, res): Promise<void> => {
  const strategyId = parseStrategyId(req.params.strategyId);
  if (!strategyId) {
    res.status(400).json({ error: "Invalid strategyId" });
    return;
  }

  const limit = Math.min(Math.max(Number.parseInt(String(req.query.limit ?? "50"), 10) || 50, 1), 200);
  const { scope, userId } = await resolveScope(req);
  const live = await listRecentClosedTrades(strategyId, userId, limit);
  let source: "live" | "signals" = "live";
  let mapped = live.map((t) => ({
    id: String(t.id),
    symbol: t.symbol,
    side: t.side,
    quantity: Number(t.quantity),
    entryPrice: Number(t.entryPrice),
    exitPrice: t.exitPrice != null ? Number(t.exitPrice) : null,
    pnl: t.pnl != null ? Number(t.pnl) : null,
    pnlPercent: t.pnlPercent != null ? Number(t.pnlPercent) : null,
    entryAt: t.entryAt,
    exitAt: t.exitAt,
    exchange: t.exchange,
  }));
  if (mapped.length === 0) {
    const shadow = await listShadowRecentClosedTrades(strategyId, limit);
    if (shadow.length > 0) {
      source = "signals";
      mapped = shadow.map((t) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        quantity: t.quantity,
        entryPrice: t.entryPrice,
        exitPrice: t.exitPrice,
        pnl: t.pnl,
        pnlPercent: t.pnlPercent,
        entryAt: t.entryAt,
        exitAt: t.exitAt,
        exchange: t.exchange,
      }));
    }
  }

  res.json({ scope, source, trades: mapped });
});

/** Equity curve for the strategy chart. */
router.get("/strategy-performance/:strategyId/equity-curve", requireAuth, async (req, res): Promise<void> => {
  const strategyId = parseStrategyId(req.params.strategyId);
  if (!strategyId) {
    res.status(400).json({ error: "Invalid strategyId" });
    return;
  }

  const { scope, userId } = await resolveScope(req);
  let points = await computeEquityCurve(strategyId, userId);
  let source: "live" | "signals" = "live";
  if (points.length === 0) {
    const shadow = await computeShadowEquityCurve(strategyId);
    if (shadow.length > 0) {
      source = "signals";
      points = shadow;
    }
  }
  res.json({ scope, source, points });
});

/**
 * Lightweight summary for every strategy the calling user is subscribed to.
 * Used to power the "Strategy Performance" cards on the dashboard.
 */
router.get("/strategy-performance", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  // A user may now subscribe multiple accounts to the same strategy, so
  // distinct() the strategy rows before computing performance — performance
  // is aggregated across all of the user's accounts inside computeStrategyPerformance.
  const subRows = await db
    .selectDistinct({
      id: strategiesTable.id,
      name: strategiesTable.name,
      slug: strategiesTable.slug,
      tradingPair: strategiesTable.tradingPair,
      isActive: strategiesTable.isActive,
    })
    .from(userStrategiesTable)
    .innerJoin(strategiesTable, eq(strategiesTable.id, userStrategiesTable.strategyId))
    .where(eq(userStrategiesTable.userId, userId));
  const subs = subRows;

  const items = await Promise.all(
    subs.map(async (s) => {
      const computed = await computeStrategyPerformance({ strategyId: s.id, userId });
      // Re-fetch the full strategy to pick up override columns for the summary.
      const [full] = await db.select().from(strategiesTable).where(eq(strategiesTable.id, s.id)).limit(1);
      const summary = full ? applyPerformanceOverrides(computed, full) : { ...computed, overridden: false };
      return { strategy: s, ...summary };
    }),
  );

  res.json({ items });
});

// ── PUBLIC (no auth) endpoints ───────────────────────────────────────────────
//
// These power the marketing strategy-preview page (`/strategies/:slug/preview`)
// so prospective users can see real performance before signing up. They are
// aggregate-only (scope = "all") and use the same shadow-from-signals fallback
// the authenticated endpoints use, so even strategies with no live trades yet
// will show a meaningful preview.

async function loadPublicStrategy(slug: string) {
  const [strategy] = await db
    .select()
    .from(strategiesTable)
    .where(eq(strategiesTable.slug, slug))
    .limit(1);
  if (!strategy || !strategy.isActive) return null;
  return strategy;
}

router.get("/public/strategies/:slug/summary", async (req, res): Promise<void> => {
  const strategy = await loadPublicStrategy(req.params.slug);
  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  let computed = await computeStrategyPerformance({ strategyId: strategy.id });
  let source: "live" | "signals" = "live";
  if (computed.totalTrades === 0) {
    computed = await computeShadowStrategyPerformance(strategy.id);
    if (computed.totalTrades > 0) source = "signals";
  }
  const summary = applyPerformanceOverrides(computed, strategy);

  res.json({
    scope: "all" as const,
    source,
    strategy: {
      id: strategy.id,
      name: strategy.name,
      slug: strategy.slug,
      description: strategy.description,
      tradingPair: strategy.tradingPair,
      binanceSymbol: strategy.binanceSymbol,
      baseAsset: strategy.baseAsset,
      timeframe: strategy.timeframe,
      isActive: strategy.isActive,
    },
    ...summary,
  });
});

router.get("/public/strategies/:slug/trades", async (req, res): Promise<void> => {
  const strategy = await loadPublicStrategy(req.params.slug);
  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }
  const limit = Math.min(Math.max(Number.parseInt(String(req.query.limit ?? "30"), 10) || 30, 1), 100);

  const live = await listRecentClosedTrades(strategy.id, undefined, limit);
  let source: "live" | "signals" = "live";
  let mapped = live.map((t) => ({
    id: String(t.id),
    symbol: t.symbol,
    side: t.side,
    quantity: Number(t.quantity),
    entryPrice: Number(t.entryPrice),
    exitPrice: t.exitPrice != null ? Number(t.exitPrice) : null,
    pnl: t.pnl != null ? Number(t.pnl) : null,
    pnlPercent: t.pnlPercent != null ? Number(t.pnlPercent) : null,
    entryAt: t.entryAt,
    exitAt: t.exitAt,
    exchange: t.exchange,
  }));
  if (mapped.length === 0) {
    const shadow = await listShadowRecentClosedTrades(strategy.id, limit);
    if (shadow.length > 0) {
      source = "signals";
      mapped = shadow.map((t) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        quantity: t.quantity,
        entryPrice: t.entryPrice,
        exitPrice: t.exitPrice,
        pnl: t.pnl,
        pnlPercent: t.pnlPercent,
        entryAt: t.entryAt,
        exitAt: t.exitAt,
        exchange: t.exchange,
      }));
    }
  }

  res.json({ scope: "all" as const, source, trades: mapped });
});

router.get("/public/strategies/:slug/equity-curve", async (req, res): Promise<void> => {
  const strategy = await loadPublicStrategy(req.params.slug);
  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  let points = await computeEquityCurve(strategy.id, undefined);
  let source: "live" | "signals" = "live";
  if (points.length === 0) {
    const shadow = await computeShadowEquityCurve(strategy.id);
    if (shadow.length > 0) {
      source = "signals";
      points = shadow;
    }
  }
  res.json({ scope: "all" as const, source, points });
});

export default router;
