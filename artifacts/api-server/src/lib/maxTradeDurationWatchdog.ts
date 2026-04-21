import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import {
  db,
  strategiesTable,
  userStrategiesTable,
  apiKeysTable,
  usersTable,
  webhookLogsTable,
  tradeLogsTable,
} from "@workspace/db";
import { decrypt } from "./crypto";
import { placeExchangeOrder, resolveSymbolForExchange } from "./exchanges";
import { logger } from "./logger";
import { withRetry, isTransientFailure } from "./tradeQueue";
import { pushNotification } from "./notificationService";

const TICK_INTERVAL_MS = 60_000;
const RETRY_ATTEMPTS = 3;
const RETRY_BASE_MS = 200;

let timer: NodeJS.Timeout | null = null;

/**
 * Force-flat one strategy: send a `reduce_only` opposite-direction market
 * order on every subscribed account, mark hasOpenPosition = false, and log
 * a synthetic webhook entry so the user sees what happened in their logs.
 *
 * Wrapped in a transaction with FOR UPDATE on the strategy row so a real
 * webhook hitting at the same time can't double-update the position state.
 */
async function forceFlatStrategy(strategyId: number): Promise<void> {
  const start = Date.now();

  // Decide and lock under one txn — same locking discipline as the regular
  // webhook dispatcher, so the watchdog and a live signal can never race.
  const dispatch = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT 1 FROM strategies WHERE id = ${strategyId} FOR UPDATE`);

    const [strategy] = await tx
      .select()
      .from(strategiesTable)
      .where(eq(strategiesTable.id, strategyId))
      .limit(1);
    if (!strategy) return null;

    // Defence-in-depth: re-check the conditions inside the lock. If a real
    // exit signal landed in the small window between the watchdog scan and
    // this txn, hasOpenPosition will already be false and we bail out.
    if (!strategy.hasOpenPosition) return null;
    if (!strategy.maxTradeDurationMinutes) return null;
    if (!strategy.lastSignalAt) return null;

    const ageMs = Date.now() - strategy.lastSignalAt.getTime();
    const limitMs = strategy.maxTradeDurationMinutes * 60_000;
    if (ageMs < limitMs) return null;

    // We don't actually know the symbol or quantity per-user with certainty
    // — the closing order has to invert the last signal direction and use
    // the strategy's default symbol/quantity. Per-user `tradeQuantity` is
    // applied at execution time as it is for a normal signal.
    const lastAction = strategy.lastSignalAction === "buy" ? "buy" : "sell";
    const closingAction: "buy" | "sell" = lastAction === "buy" ? "sell" : "buy";
    // We log the Delta-style symbol on the synthetic webhook entry for the
    // operator's reference. Each subscriber's actual order uses the symbol
    // resolved from THEIR exchange below — so a Binance subscriber will get
    // their reduce-only close on the matching `binanceSymbol`.
    const symbol = strategy.tradingPair ?? strategy.binanceSymbol;
    if (!symbol) {
      logger.warn(
        { strategyId, name: strategy.name },
        "Watchdog wants to flat strategy but no symbol is configured for any exchange — skipping",
      );
      return null;
    }

    // Mark strategy flat FIRST so a concurrent webhook sees the right state
    // even if some per-account orders fail. We accept the trade-off: in
    // worst case, a failed close leaves the user's exchange position open
    // but our flag says flat. The user is notified of the failure so they
    // can close manually.
    await tx
      .update(strategiesTable)
      .set({ hasOpenPosition: false, lastSignalAt: new Date() })
      .where(eq(strategiesTable.id, strategyId));

    // Auto-release the mid-trade safety gate. Mirrors the explicit-exit
    // path in webhook.ts: when the strategy goes flat — for ANY reason,
    // including this watchdog timeout — every pending subscriber is
    // cleared so the next entry signal dispatches to them. Without this,
    // users who joined mid-trade would stay stuck whenever a position
    // ended via watchdog instead of an explicit TradingView exit.
    await tx
      .update(userStrategiesTable)
      .set({ pendingEntry: false, pendingReason: null })
      .where(
        and(
          eq(userStrategiesTable.strategyId, strategyId),
          eq(userStrategiesTable.pendingEntry, true),
        ),
      );

    // We deliberately do NOT filter by `isSubscribed` or
    // `subscriptionExpiresAt` here — if the user's plan lapsed while they
    // had a position open through this strategy, we still owe them the
    // exit. Leaving them long/short on the exchange because their billing
    // ran out would be far worse than placing one extra reduce-only close.
    const subs = await tx
      .select({ user: usersTable, apiKey: apiKeysTable })
      .from(userStrategiesTable)
      .innerJoin(apiKeysTable, eq(apiKeysTable.id, userStrategiesTable.apiKeyId))
      .innerJoin(usersTable, eq(usersTable.id, userStrategiesTable.userId))
      .where(
        and(
          eq(userStrategiesTable.strategyId, strategyId),
          eq(userStrategiesTable.pendingEntry, false),
          eq(usersTable.tradingEnabled, true),
          eq(usersTable.isBanned, false),
        ),
      );

    return { strategy, subs, closingAction, symbol };
  });

  if (!dispatch) return;

  const { strategy, subs, closingAction, symbol } = dispatch;

  // Synthetic webhook log so the operator/user can see "watchdog fired"
  // alongside the real signals in the Webhook Logs UI.
  const [synthLog] = await db
    .insert(webhookLogsTable)
    .values({
      strategyId,
      action: closingAction,
      symbol,
      price: null,
      algorithm: "WATCHDOG_TIMEOUT",
      rawPayload: JSON.stringify({
        source: "max_trade_duration_watchdog",
        reason: `Position open longer than ${strategy.maxTradeDurationMinutes} minutes — auto-flattening`,
        triggeredAt: new Date().toISOString(),
      }),
      usersProcessed: 0,
      tradesExecuted: 0,
      errors: 0,
    })
    .returning();

  let executed = 0;
  let errors = 0;

  await Promise.all(
    subs.map(async ({ user, apiKey }) => {
      // Resolve the right symbol for THIS user's exchange. If the strategy
      // doesn't have a symbol on that exchange, skip cleanly with a logged
      // failure rather than sending a wrong-symbol close.
      const perKeySymbol = resolveSymbolForExchange(apiKey.exchange, {
        tradingPair: strategy.tradingPair,
        binanceSymbol: strategy.binanceSymbol,
      });
      if (!perKeySymbol) {
        errors++;
        logger.warn(
          { strategyId, userId: user.id, exchange: apiKey.exchange },
          "Watchdog skipped user — strategy has no symbol for their exchange",
        );
        return;
      }
      try {
        const decKey = decrypt(apiKey.encryptedApiKey);
        const decSec = decrypt(apiKey.encryptedApiSecret);

        // Per-account override wins (matches the live webhook path), so the
        // close uses the same units that opened the position. Falls back to
        // the legacy user-level qty * multiplier when not set.
        const qty = (() => {
          const perAccount = apiKey.tradeQuantity != null ? parseFloat(apiKey.tradeQuantity) : NaN;
          if (Number.isFinite(perAccount) && perAccount > 0) return perAccount;
          const userQty = parseFloat(user.tradeQuantity ?? strategy.defaultQuantity) || parseFloat(strategy.defaultQuantity) || 1;
          const multiplier = user.tradeMultiplier ?? 1;
          return userQty * multiplier;
        })();

        const clientOrderId = `wd${synthLog.id}-u${user.id}-k${apiKey.id}`;

        const result = await withRetry(
          async () => {
            const r = await placeExchangeOrder(apiKey.exchange, decKey, decSec, perKeySymbol, closingAction, qty, {
              clientOrderId,
              // CRITICAL: reduce_only means the exchange rejects the order
              // if it would open a new position. So if the user is already
              // flat (e.g. closed manually), this is a no-op rather than
              // putting them into the OPPOSITE side.
              reduceOnly: true,
            });
            // Make withRetry actually retry transient soft failures (the
            // adapters return { success:false } instead of throwing for
            // network/5xx/rate-limit). Hard rejections are returned as-is.
            if (!r.success && isTransientFailure(r.message)) {
              const e = new Error(r.message) as Error & { __soft?: typeof r };
              e.__soft = r;
              throw e;
            }
            return r;
          },
          {
            attempts: RETRY_ATTEMPTS,
            baseDelayMs: RETRY_BASE_MS,
            isRetryable: (err) => {
              const msg = err instanceof Error ? err.message : String(err);
              return isTransientFailure(msg);
            },
          },
        ).catch((err: Error & { __soft?: { success: false; message: string } }) => {
          if (err.__soft) return err.__soft;
          return {
            success: false as const,
            message: err instanceof Error ? err.message : "Unknown error after retries",
          };
        });

        // Record the symbol that was actually sent to the user's exchange
        // (perKeySymbol), not the strategy's Delta-style alias. This keeps
        // per-symbol audit/grouping correct for Binance subscribers.
        await db.insert(tradeLogsTable).values({
          userId: user.id,
          strategyId,
          symbol: perKeySymbol,
          action: closingAction,
          quantity: qty.toString(),
          price: null,
          status: result.success ? "success" : "failed",
          errorMessage: result.success ? null : `[watchdog auto-flat] ${result.message}`,
          algorithm: "WATCHDOG_TIMEOUT",
          exchange: apiKey.exchange,
          rawResponse: ("rawResponse" in result ? result.rawResponse : null) || null,
        });

        await pushNotification(user.id, {
          type: "trade_executed",
          strategyName: strategy.name,
          symbol: perKeySymbol,
          action: closingAction,
          status: result.success ? "success" : "failed",
          quantity: qty.toString(),
          timestamp: new Date().toISOString(),
          strategyId,
          watchdog: true,
        });

        if (result.success) executed++;
        else errors++;
      } catch (err) {
        errors++;
        logger.error(
          { err, strategyId, userId: user.id, apiKeyId: apiKey.id },
          "Watchdog auto-flat failed for user",
        );
      }
    }),
  );

  await db
    .update(webhookLogsTable)
    .set({ usersProcessed: subs.length, tradesExecuted: executed, errors })
    .where(eq(webhookLogsTable.id, synthLog.id));

  logger.warn(
    {
      strategyId,
      strategy: strategy.slug,
      maxMinutes: strategy.maxTradeDurationMinutes,
      subs: subs.length,
      executed,
      errors,
      elapsedMs: Date.now() - start,
    },
    "Max-trade-duration watchdog fired — auto-flattened stale position",
  );
}

async function tick(): Promise<void> {
  try {
    // Find strategies whose open position has aged out. Cheap query —
    // bounded by the number of active strategies (small).
    const stale = await db
      .select({ id: strategiesTable.id })
      .from(strategiesTable)
      .where(
        and(
          eq(strategiesTable.hasOpenPosition, true),
          eq(strategiesTable.isActive, true),
          isNotNull(strategiesTable.maxTradeDurationMinutes),
          isNotNull(strategiesTable.lastSignalAt),
          // age > maxTradeDurationMinutes  ⇔  lastSignalAt < now - maxTradeDurationMinutes minutes
          lt(
            strategiesTable.lastSignalAt,
            sql`NOW() - (${strategiesTable.maxTradeDurationMinutes} || ' minutes')::interval`,
          ),
        ),
      );

    if (stale.length === 0) return;
    logger.info({ count: stale.length }, "Watchdog: found stale open positions, dispatching auto-flat");

    // Sequentially to keep DB connection pressure low. Each strategy fans
    // out across users in parallel internally.
    for (const s of stale) {
      try {
        await forceFlatStrategy(s.id);
      } catch (err) {
        logger.error({ err, strategyId: s.id }, "Watchdog: forceFlatStrategy threw");
      }
    }
  } catch (err) {
    logger.error({ err }, "Watchdog tick failed");
  }
}

export function startMaxTradeDurationWatchdog(): void {
  if (timer) return;
  // First tick after a short delay so the server can finish its bootstrap
  // before we start scanning.
  setTimeout(() => {
    void tick();
    timer = setInterval(() => void tick(), TICK_INTERVAL_MS);
  }, 5_000);
  logger.info({ intervalMs: TICK_INTERVAL_MS }, "Max-trade-duration watchdog started");
}

export function stopMaxTradeDurationWatchdog(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
