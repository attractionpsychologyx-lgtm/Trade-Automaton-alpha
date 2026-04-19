/**
 * Strategy performance helpers.
 *
 * - `upsertTradeFromExecution`  : called from the webhook after a fill is placed.
 *                                 Opens a new trade or closes an opposite-side open trade.
 * - `computeStrategyPerformance`: aggregates closed trades into the metrics
 *                                 returned by the /api/strategy-performance endpoints.
 */
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, tradesTable, webhookLogsTable, type Strategy, type Trade } from "@workspace/db";
import { logger } from "./logger";

type TradeAction = "buy" | "sell";

interface UpsertArgs {
  userId: number;
  strategyId: number | null;
  apiKeyId: number | null;
  symbol: string;
  action: TradeAction;
  quantity: number;
  price: number | undefined;
  exchange: string;
}

/**
 * Pair an executed fill with an existing open trade or open a new one.
 *
 * Semantics (TradingView-style flips):
 *   - "buy"  closes any open SHORT for the (user, strategy, symbol) tuple, then opens a LONG.
 *   - "sell" closes any open LONG  for the (user, strategy, symbol) tuple, then opens a SHORT.
 *
 * If the new fill is in the same direction as an already-open trade, we treat it
 * as a no-op (we don't stack positions in v1) so the open position is preserved.
 *
 * Trades are only tracked when `strategyId` and `price` are both present.
 * Failures are logged but never thrown — performance tracking must never break
 * the trade-execution path.
 */
export async function upsertTradeFromExecution(args: UpsertArgs): Promise<void> {
  const { userId, strategyId, apiKeyId, symbol, action, quantity, price, exchange } = args;

  if (!strategyId || price == null || !Number.isFinite(price) || price <= 0 || quantity <= 0) {
    return;
  }

  try {
    const desiredSide: "long" | "short" = action === "buy" ? "long" : "short";
    const closingSide: "long" | "short" = desiredSide === "long" ? "short" : "long";

    // Open-position lookup is scoped by apiKeyId so each connected exchange
    // account has its own independent position ledger. When apiKeyId is null
    // (legacy / pre-multi-key rows), we fall back to the old (user, strategy,
    // symbol) lookup so historical rows still close cleanly.
    const apiKeyClause = apiKeyId == null
      ? sql`${tradesTable.apiKeyId} IS NULL`
      : eq(tradesTable.apiKeyId, apiKeyId);

    const [openTrade] = await db
      .select()
      .from(tradesTable)
      .where(
        and(
          eq(tradesTable.userId, userId),
          eq(tradesTable.strategyId, strategyId),
          eq(tradesTable.symbol, symbol),
          eq(tradesTable.status, "open"),
          apiKeyClause,
        ),
      )
      .limit(1);

    if (openTrade) {
      if (openTrade.side === closingSide) {
        const entry = Number(openTrade.entryPrice);
        const qty = Number(openTrade.quantity);
        const pnl = openTrade.side === "long" ? (price - entry) * qty : (entry - price) * qty;
        const notional = entry * qty;
        const pnlPct = notional > 0 ? (pnl / notional) * 100 : 0;

        await db
          .update(tradesTable)
          .set({
            status: "closed",
            exitPrice: price.toString(),
            exitAt: new Date(),
            pnl: pnl.toFixed(8),
            pnlPercent: pnlPct.toFixed(4),
          })
          .where(eq(tradesTable.id, openTrade.id));

        logger.info(
          { userId, strategyId, symbol, tradeId: openTrade.id, pnl, pnlPct },
          "Closed trade from execution",
        );
        return;
      }
      // Same-side fill on an already-open trade — ignore (no stacking in v1)
      return;
    }

    const [created] = await db
      .insert(tradesTable)
      .values({
        userId,
        strategyId,
        apiKeyId,
        symbol,
        side: desiredSide,
        status: "open",
        quantity: quantity.toString(),
        entryPrice: price.toString(),
        exchange,
      })
      .returning({ id: tradesTable.id });

    logger.info(
      { userId, strategyId, symbol, side: desiredSide, tradeId: created?.id },
      "Opened new trade from execution",
    );
  } catch (err) {
    logger.error({ err, userId, strategyId, symbol }, "Failed to upsert trade from execution");
  }
}

export interface PerformanceSummary {
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakEvenTrades: number;
  winRate: number;     // 0-100
  totalPnl: number;
  averagePnl: number;
  bestTradePnl: number;
  worstTradePnl: number;
  maxDrawdown: number; // absolute, in same currency as pnl
  maxDrawdownPercent: number;
}

interface PerformanceFilters {
  strategyId: number;
  userId?: number; // when supplied, scopes to that user only
}

/**
 * Aggregate closed trades into a summary suitable for dashboard cards.
 * Drawdown is computed off the equity curve (cumulative PnL) of closed trades
 * sorted by their exit time.
 */
export async function computeStrategyPerformance(filters: PerformanceFilters): Promise<PerformanceSummary> {
  const { strategyId, userId } = filters;

  const baseConditions = [eq(tradesTable.strategyId, strategyId)];
  if (userId !== undefined) baseConditions.push(eq(tradesTable.userId, userId));

  // Counts for open / closed trades
  const [counts] = await db
    .select({
      total: sql<number>`COUNT(*)::int`,
      open: sql<number>`SUM(CASE WHEN ${tradesTable.status} = 'open'   THEN 1 ELSE 0 END)::int`,
      closed: sql<number>`SUM(CASE WHEN ${tradesTable.status} = 'closed' THEN 1 ELSE 0 END)::int`,
    })
    .from(tradesTable)
    .where(and(...baseConditions));

  const closedConditions = [...baseConditions, eq(tradesTable.status, "closed")];

  const closed: Trade[] = await db
    .select()
    .from(tradesTable)
    .where(and(...closedConditions))
    .orderBy(asc(tradesTable.exitAt));

  if (closed.length === 0) {
    return {
      totalTrades: counts?.total ?? 0,
      openTrades: counts?.open ?? 0,
      closedTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      breakEvenTrades: 0,
      winRate: 0,
      totalPnl: 0,
      averagePnl: 0,
      bestTradePnl: 0,
      worstTradePnl: 0,
      maxDrawdown: 0,
      maxDrawdownPercent: 0,
    };
  }

  let totalPnl = 0;
  let winning = 0;
  let losing = 0;
  let breakEven = 0;
  let best = -Infinity;
  let worst = Infinity;

  let runningEquity = 0;
  let peakEquity = 0;
  let maxDrawdown = 0;
  let maxDrawdownPct = 0;

  for (const t of closed) {
    const pnl = Number(t.pnl ?? 0);
    totalPnl += pnl;

    if (pnl > 0) winning++;
    else if (pnl < 0) losing++;
    else breakEven++;

    if (pnl > best) best = pnl;
    if (pnl < worst) worst = pnl;

    runningEquity += pnl;
    if (runningEquity > peakEquity) peakEquity = runningEquity;
    const drawdown = peakEquity - runningEquity;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownPct = peakEquity > 0 ? (drawdown / peakEquity) * 100 : 0;
    }
  }

  const closedCount = closed.length;
  return {
    totalTrades: counts?.total ?? closedCount,
    openTrades: counts?.open ?? 0,
    closedTrades: closedCount,
    winningTrades: winning,
    losingTrades: losing,
    breakEvenTrades: breakEven,
    winRate: closedCount > 0 ? (winning / closedCount) * 100 : 0,
    totalPnl,
    averagePnl: totalPnl / closedCount,
    bestTradePnl: best === -Infinity ? 0 : best,
    worstTradePnl: worst === Infinity ? 0 : worst,
    maxDrawdown,
    maxDrawdownPercent: maxDrawdownPct,
  };
}

/**
 * Compute "shadow" performance for a strategy directly from its incoming
 * webhook signals (independent of any user actually executing them).
 *
 * This lets the strategy performance page populate even when nobody is
 * subscribed yet — admins can see how the strategy *would have* performed
 * based on the alert prices TradingView sent.
 *
 * Pairing is per-symbol, in chronological order: the first signal opens a
 * position, an opposite-side signal closes it (and immediately opens a new
 * one in the new direction). Same-side signals on an open position are
 * ignored (no stacking, mirrors `upsertTradeFromExecution`).
 */
export interface ShadowClosedTrade {
  id: string;          // synthetic id (e.g. "sig-12-15")
  symbol: string;
  side: "long" | "short";
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  pnlPercent: number;
  entryAt: Date;
  exitAt: Date;
  exchange: string;
}

interface ShadowResult {
  closed: ShadowClosedTrade[];
  open: number;
}

async function computeShadowTrades(strategyId: number): Promise<ShadowResult> {
  const signals = await db
    .select({
      id: webhookLogsTable.id,
      action: webhookLogsTable.action,
      symbol: webhookLogsTable.symbol,
      price: webhookLogsTable.price,
      createdAt: webhookLogsTable.createdAt,
    })
    .from(webhookLogsTable)
    .where(eq(webhookLogsTable.strategyId, strategyId))
    .orderBy(asc(webhookLogsTable.createdAt));

  // Per-symbol open position so flips pair correctly across multiple symbols.
  const openBySymbol = new Map<
    string,
    { side: "long" | "short"; entryPrice: number; entryAt: Date; entrySignalId: number }
  >();
  const closed: ShadowClosedTrade[] = [];

  for (const sig of signals) {
    const action = sig.action.toLowerCase();
    if (action !== "buy" && action !== "sell") continue;
    const price = sig.price != null ? Number(sig.price) : NaN;
    if (!Number.isFinite(price) || price <= 0) continue;

    const desiredSide: "long" | "short" = action === "buy" ? "long" : "short";
    const closingSide: "long" | "short" = desiredSide === "long" ? "short" : "long";
    const open = openBySymbol.get(sig.symbol);

    if (open) {
      if (open.side === closingSide) {
        const qty = 1; // shadow trades use unit quantity
        const pnl = open.side === "long" ? (price - open.entryPrice) * qty : (open.entryPrice - price) * qty;
        const notional = open.entryPrice * qty;
        const pnlPct = notional > 0 ? (pnl / notional) * 100 : 0;
        closed.push({
          id: `sig-${open.entrySignalId}-${sig.id}`,
          symbol: sig.symbol,
          side: open.side,
          quantity: qty,
          entryPrice: open.entryPrice,
          exitPrice: price,
          pnl,
          pnlPercent: pnlPct,
          entryAt: open.entryAt,
          exitAt: sig.createdAt,
          exchange: "shadow",
        });
        openBySymbol.delete(sig.symbol);
        // Same-bar flip: open the new direction immediately.
        openBySymbol.set(sig.symbol, {
          side: desiredSide,
          entryPrice: price,
          entryAt: sig.createdAt,
          entrySignalId: sig.id,
        });
        continue;
      }
      // Same-side signal on an already-open shadow position — skip.
      continue;
    }

    openBySymbol.set(sig.symbol, {
      side: desiredSide,
      entryPrice: price,
      entryAt: sig.createdAt,
      entrySignalId: sig.id,
    });
  }

  return { closed, open: openBySymbol.size };
}

function summariseClosed(
  closed: Array<{ pnl: number }>,
  openCount: number,
): PerformanceSummary {
  if (closed.length === 0) {
    return {
      totalTrades: openCount,
      openTrades: openCount,
      closedTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      breakEvenTrades: 0,
      winRate: 0,
      totalPnl: 0,
      averagePnl: 0,
      bestTradePnl: 0,
      worstTradePnl: 0,
      maxDrawdown: 0,
      maxDrawdownPercent: 0,
    };
  }

  let totalPnl = 0;
  let winning = 0, losing = 0, breakEven = 0;
  let best = -Infinity, worst = Infinity;
  let runningEquity = 0, peakEquity = 0;
  let maxDrawdown = 0, maxDrawdownPct = 0;

  for (const t of closed) {
    const pnl = t.pnl;
    totalPnl += pnl;
    if (pnl > 0) winning++;
    else if (pnl < 0) losing++;
    else breakEven++;
    if (pnl > best) best = pnl;
    if (pnl < worst) worst = pnl;
    runningEquity += pnl;
    if (runningEquity > peakEquity) peakEquity = runningEquity;
    const dd = peakEquity - runningEquity;
    if (dd > maxDrawdown) {
      maxDrawdown = dd;
      maxDrawdownPct = peakEquity > 0 ? (dd / peakEquity) * 100 : 0;
    }
  }

  return {
    totalTrades: closed.length + openCount,
    openTrades: openCount,
    closedTrades: closed.length,
    winningTrades: winning,
    losingTrades: losing,
    breakEvenTrades: breakEven,
    winRate: (winning / closed.length) * 100,
    totalPnl,
    averagePnl: totalPnl / closed.length,
    bestTradePnl: best === -Infinity ? 0 : best,
    worstTradePnl: worst === Infinity ? 0 : worst,
    maxDrawdown,
    maxDrawdownPercent: maxDrawdownPct,
  };
}

export async function computeShadowStrategyPerformance(strategyId: number): Promise<PerformanceSummary> {
  const { closed, open } = await computeShadowTrades(strategyId);
  return summariseClosed(closed, open);
}

export async function computeShadowEquityCurve(
  strategyId: number,
): Promise<Array<{ t: string; pnl: number; cumulative: number }>> {
  const { closed } = await computeShadowTrades(strategyId);
  let cum = 0;
  return closed.map((t) => {
    cum += t.pnl;
    return { t: t.exitAt.toISOString(), pnl: t.pnl, cumulative: cum };
  });
}

export async function listShadowRecentClosedTrades(
  strategyId: number,
  limit = 50,
): Promise<ShadowClosedTrade[]> {
  const { closed } = await computeShadowTrades(strategyId);
  return closed.slice(-limit).reverse();
}

/**
 * Apply admin-set performance overrides on top of computed metrics.
 *
 * Each `override*` column on the strategy is independently nullable. When a
 * column is non-null, the corresponding metric in the response is replaced
 * with the override value. The `overridden` flag tells the frontend that at
 * least one displayed metric is admin-set rather than computed.
 */
export function applyPerformanceOverrides(
  computed: PerformanceSummary,
  strategy: Pick<
    Strategy,
    | "overrideTotalTrades"
    | "overrideClosedTrades"
    | "overrideWinningTrades"
    | "overrideLosingTrades"
    | "overrideWinRate"
    | "overrideTotalPnl"
    | "overrideAveragePnl"
    | "overrideBestTradePnl"
    | "overrideWorstTradePnl"
    | "overrideMaxDrawdown"
    | "overrideMaxDrawdownPercent"
  >,
): PerformanceSummary & { overridden: boolean } {
  let overridden = false;
  const out: PerformanceSummary & { overridden: boolean } = { ...computed, overridden: false };

  const setInt = (k: keyof PerformanceSummary, v: number | null | undefined) => {
    if (v != null) {
      (out as unknown as Record<string, number>)[k as string] = v;
      overridden = true;
    }
  };
  const setNum = (k: keyof PerformanceSummary, v: string | null | undefined) => {
    if (v != null) {
      const n = Number(v);
      if (Number.isFinite(n)) {
        (out as unknown as Record<string, number>)[k as string] = n;
        overridden = true;
      }
    }
  };

  setInt("totalTrades", strategy.overrideTotalTrades);
  setInt("closedTrades", strategy.overrideClosedTrades);
  setInt("winningTrades", strategy.overrideWinningTrades);
  setInt("losingTrades", strategy.overrideLosingTrades);
  setNum("winRate", strategy.overrideWinRate);
  setNum("totalPnl", strategy.overrideTotalPnl);
  setNum("averagePnl", strategy.overrideAveragePnl);
  setNum("bestTradePnl", strategy.overrideBestTradePnl);
  setNum("worstTradePnl", strategy.overrideWorstTradePnl);
  setNum("maxDrawdown", strategy.overrideMaxDrawdown);
  setNum("maxDrawdownPercent", strategy.overrideMaxDrawdownPercent);

  out.overridden = overridden;
  return out;
}

/**
 * Equity curve (cumulative PnL) used to draw the dashboard chart.
 * Returns one point per closed trade in chronological order.
 */
export async function computeEquityCurve(
  strategyId: number,
  userId?: number,
): Promise<Array<{ t: string; pnl: number; cumulative: number }>> {
  const conds = [eq(tradesTable.strategyId, strategyId), eq(tradesTable.status, "closed")];
  if (userId !== undefined) conds.push(eq(tradesTable.userId, userId));

  const rows = await db
    .select({
      pnl: tradesTable.pnl,
      exitAt: tradesTable.exitAt,
    })
    .from(tradesTable)
    .where(and(...conds))
    .orderBy(asc(tradesTable.exitAt));

  let cumulative = 0;
  return rows.map((r) => {
    const pnl = Number(r.pnl ?? 0);
    cumulative += pnl;
    return {
      t: (r.exitAt ?? new Date()).toISOString(),
      pnl,
      cumulative,
    };
  });
}

export async function listRecentClosedTrades(
  strategyId: number,
  userId: number | undefined,
  limit = 50,
): Promise<Trade[]> {
  const conds = [eq(tradesTable.strategyId, strategyId), eq(tradesTable.status, "closed")];
  if (userId !== undefined) conds.push(eq(tradesTable.userId, userId));

  return db
    .select()
    .from(tradesTable)
    .where(and(...conds))
    .orderBy(desc(tradesTable.exitAt))
    .limit(limit);
}
