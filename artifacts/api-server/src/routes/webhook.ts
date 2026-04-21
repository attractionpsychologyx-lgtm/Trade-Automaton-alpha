import { Router, type IRouter } from "express";
import { eq, and, or, gt, isNull, sql } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable, webhookLogsTable, strategiesTable, userStrategiesTable, tradesTable } from "@workspace/db";
import { TradingViewWebhookBody } from "@workspace/api-zod";
import { decrypt } from "../lib/crypto";
import { placeExchangeOrder, resolveSymbolForExchange } from "../lib/exchanges";
import { logger } from "../lib/logger";
import { pushNotification } from "../lib/notificationService";
import { upsertTradeFromExecution } from "../lib/performance";
import { enqueueTradeBatch, isTransientFailure, withRetry } from "../lib/tradeQueue";

const router: IRouter = Router();

/**
 * Legacy webhook secret. The modern per-strategy endpoint uses
 * `strategy.webhookSecret` from the DB (random, per-strategy) and is the
 * recommended path. The legacy endpoint still requires an explicit
 * WEBHOOK_SECRET — we no longer fall back to SESSION_SECRET (different
 * trust boundary) and we never use a hardcoded default.
 *
 * If WEBHOOK_SECRET is missing, the legacy endpoint refuses every request
 * with 503 instead of silently accepting a known/guessable secret.
 */
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? null;
if (!WEBHOOK_SECRET) {
  logger.warn(
    "WEBHOOK_SECRET is not set — legacy /api/webhook/tradingview endpoint will refuse all requests. " +
    "Use per-strategy webhook URLs (/api/webhook/tradingview/:slug) which carry their own per-strategy secret.",
  );
}

/**
 * Cross-request idempotency cache for the strategy-bound webhook.
 *
 * TradingView frequently retries the same alert (network blips, 5xx from us,
 * its own internal retries) and the previous version of this code derived the
 * client-order-id from `webhookLogId`, which is fresh on every retry — meaning
 * duplicate signals could place duplicate orders.
 *
 * Now we hash (strategyId, action, symbol, quantity, price, algorithm) and
 * cache the resulting `webhookLogId` for `DEDUP_TTL_MS`. A repeat within the
 * window is acknowledged with the original log id and skips fan-out entirely.
 */
const DEDUP_TTL_MS = 60_000;
type DedupEntry = { webhookLogId: number; expiresAt: number };
const recentWebhookDedup = new Map<string, DedupEntry>();
function dedupKey(parts: Array<string | number | null | undefined>): string {
  return parts.map(p => (p === null || p === undefined ? "" : String(p))).join("|");
}
function pruneDedupCache(now: number) {
  if (recentWebhookDedup.size < 256) return;
  for (const [k, v] of recentWebhookDedup) {
    if (v.expiresAt <= now) recentWebhookDedup.delete(k);
  }
}

/** Per-trade retry tuning. Kept conservative so we never hammer the exchange. */
const TRADE_RETRY_ATTEMPTS = 3;
const TRADE_RETRY_BASE_MS = 200;

function sanitizePayload(body: Record<string, unknown>): string {
  const { secret: _secret, ...rest } = body;
  return JSON.stringify(rest);
}

/**
 * Pre-normalises a TradingView payload so common variations are accepted:
 *   - action / side / direction / order_action  → action
 *   - "BUY"/"SELL"/"Long"/"Short"/"sell_to_close" → "buy" | "sell"
 *   - ticker / pair → symbol
 *   - qty / size / contracts → quantity
 *
 * TradingView Pine Script alerts vary wildly in casing and field names
 * depending on the strategy template used; without this normaliser, perfectly
 * valid sell signals get rejected by zod and never even appear in the
 * Webhook Logs UI.
 */
/**
 * Inspect the RAW action token (before normalisation collapses everything to
 * buy/sell) and decide whether the strategy is opening or closing a position.
 *
 *   - `enter_long`, `enter_short`, `buy_to_open`, `sell_to_open`  → 'entry'
 *   - `exit_long`, `exit_short`, `buy_to_close`, `sell_to_close`,
 *     `close`, `tp`, `sl`, `stop`                                 → 'exit'
 *   - Plain `buy` / `sell` / `long` / `short`                     → null (unknown)
 *
 * `null` means "we can't tell" — the caller treats unknown as conservative.
 */
function detectSignalIntent(rawAction: unknown): "entry" | "exit" | null {
  if (rawAction === undefined || rawAction === null) return null;
  const a = String(rawAction).trim().toLowerCase();
  if (/exit|close|to_close|^tp$|^sl$|stop_loss|take_profit/.test(a)) return "exit";
  if (/enter|to_open|^open$/.test(a)) return "entry";
  return null;
}

/**
 * Read TradingView's `{{strategy.market_position_size}}` placeholder.
 * Whatever the user sends as `position_size`, normalise it to:
 *
 *   - "exit"  if the value parses as the number 0
 *   - "entry" if it parses as any non-zero finite number
 *   - null    if it's missing, blank, the literal string "{{strategy.
 *             market_position_size}}" (TradingView didn't substitute),
 *             or anything else we can't make sense of
 *
 * Strings are trimmed before parsing, and we accept negative values
 * (short positions) and decimals (fractional contracts).
 */
function parsePositionSizeIntent(raw: unknown): "entry" | "exit" | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "boolean") return null;
  const s = typeof raw === "string" ? raw.trim() : raw;
  if (s === "" || (typeof s === "string" && s.startsWith("{{"))) return null;
  const n = typeof s === "number" ? s : Number(s);
  if (!Number.isFinite(n)) return null;
  return n === 0 ? "exit" : "entry";
}

function normalisePayload(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object") return {};
  const src = body as Record<string, unknown>;
  const out: Record<string, unknown> = { ...src };

  // Field aliases
  const actionRaw = src.action ?? src.side ?? src.direction ?? src.order_action ?? src.signal;
  const symbolRaw = src.symbol ?? src.ticker ?? src.pair;
  const quantityRaw = src.quantity ?? src.qty ?? src.size ?? src.contracts;

  if (actionRaw !== undefined) {
    const a = String(actionRaw).trim().toLowerCase();
    if (a === "buy" || a === "long" || a === "buy_to_open" || a === "buy_to_close" || a === "enter_long" || a === "exit_short") {
      out.action = "buy";
    } else if (a === "sell" || a === "short" || a === "sell_to_open" || a === "sell_to_close" || a === "enter_short" || a === "exit_long") {
      out.action = "sell";
    } else {
      out.action = a; // let zod reject unknown values
    }
  }

  if (symbolRaw !== undefined) {
    let s = String(symbolRaw).trim().toUpperCase();
    // Strip TradingView exchange prefix (e.g. "DELTA:ETHUSD.P" -> "ETHUSD.P")
    const colon = s.lastIndexOf(":");
    if (colon !== -1) s = s.slice(colon + 1);
    // Strip TradingView perpetual-futures suffixes that Delta does not accept:
    //   ETHUSD.P     -> ETHUSD
    //   ETHUSD.PERP  -> ETHUSD
    //   ETHUSDPERP   -> ETHUSD
    s = s.replace(/\.(P|PERP)$/i, "").replace(/PERP$/i, "");
    out.symbol = s;
  }
  if (quantityRaw !== undefined && out.quantity === undefined) {
    const q = Number(quantityRaw);
    if (Number.isFinite(q)) out.quantity = q;
  }
  if (src.price !== undefined) {
    const p = Number(src.price);
    if (Number.isFinite(p)) out.price = p;
  }

  return out;
}

/**
 * Persist a "rejected" webhook log so users can see WHY a signal was dropped
 * (bad payload, bad secret, unknown strategy). Without this, rejected signals
 * vanish silently — the user only ever sees the half that parsed cleanly.
 */
async function logRejectedWebhook(params: {
  strategyId: number | null;
  body: unknown;
  reason: string;
}): Promise<void> {
  try {
    const src = (params.body && typeof params.body === "object")
      ? params.body as Record<string, unknown>
      : {};
    const action = typeof src.action === "string" ? src.action.toLowerCase() : "unknown";
    const symbol = typeof src.symbol === "string" ? src.symbol : (typeof src.ticker === "string" ? src.ticker : "unknown");
    await db.insert(webhookLogsTable).values({
      strategyId: params.strategyId,
      action: (action === "buy" || action === "sell") ? action : "rejected",
      symbol,
      price: null,
      algorithm: null,
      rawPayload: sanitizePayload({ ...src, _rejection_reason: params.reason }),
      usersProcessed: 0,
      tradesExecuted: 0,
      errors: 1,
    });
  } catch (err) {
    logger.warn({ err }, "Failed to persist rejected webhook log");
  }
}

/**
 * Fan-out trade execution.
 *
 * - Runs every user's order in parallel via `Promise.allSettled`.
 * - Wraps the exchange call in `withRetry` so transient network / rate-limit
 *   failures get up to 3 attempts with exponential backoff.
 * - Records per-trade `elapsed_ms` (webhook → order placed) so we can monitor
 *   end-to-end latency in production logs.
 * - Updates the parent webhook log row at the end with aggregated counts.
 *
 * This function is invoked from `enqueueTradeBatch` so the original webhook
 * HTTP response is already flushed by the time we get here.
 */
async function executeTradesForUsers(
  activeUsers: Array<{ user: typeof usersTable.$inferSelect; apiKey: typeof apiKeysTable.$inferSelect }>,
  symbol: string,
  action: string,
  quantity: number | undefined,
  price: number | undefined,
  algorithm: string | undefined,
  webhookLogId: number,
  strategyId: number | null,
  strategyDefaultQuantity: string = "1",
  strategyName: string | null = null,
  receivedAt: number = Date.now(),
  /** When true, sends `reduce_only` to the exchange so the order can ONLY
   * close existing positions and never accidentally open a new one. Used by
   * the max-trade-duration watchdog when force-flatting stale trades. */
  reduceOnly: boolean = false,
  /**
   * Per-exchange symbol mapping. When supplied, each subscriber's symbol is
   * resolved from the strategy based on `apiKey.exchange` — so a Delta key
   * gets `tradingPair` (e.g. ETHUSD) and a Binance key gets `binanceSymbol`
   * (e.g. ETHUSDT). When NULL (legacy non-strategy webhook), the `symbol`
   * argument above is used as-is for every key.
   */
  strategyForSymbolMap: { tradingPair: string | null; binanceSymbol: string | null; baseAsset?: string | null } | null = null,
): Promise<{ tradesExecuted: number; errors: number }> {
  let tradesExecuted = 0;
  let errors = 0;

  const tradePromises = activeUsers.map(async ({ user, apiKey }) => {
    const userT0 = Date.now();

    // ── Account-level safety gates ──────────────────────────────────────────
    // 1) Kill switch: account is paused by the user → skip entirely.
    // 2) Max-daily-loss: today's realised P&L on this account is at or
    //    below `-maxDailyLoss` → skip until the next UTC day.
    // Both are silent skips (no failed-trade row) so the user's logs aren't
    // spammed with one error per signal while paused.
    if (apiKey.isPaused) {
      logger.info({ userId: user.id, apiKeyId: apiKey.id }, "Account is paused; skipping trade");
      return;
    }
    if (apiKey.maxDailyLoss != null) {
      const limit = parseFloat(apiKey.maxDailyLoss);
      if (Number.isFinite(limit) && limit > 0) {
        const startOfDayUtc = new Date();
        startOfDayUtc.setUTCHours(0, 0, 0, 0);
        try {
          const [{ pnl: todayPnlRaw }] = await db
            .select({ pnl: sql<string | null>`COALESCE(SUM(${tradesTable.pnl}), 0)` })
            .from(tradesTable)
            .where(and(
              eq(tradesTable.apiKeyId, apiKey.id),
              eq(tradesTable.status, "closed"),
              gt(tradesTable.exitAt, startOfDayUtc),
            ));
          const todayPnl = parseFloat(todayPnlRaw ?? "0") || 0;
          if (todayPnl <= -limit) {
            logger.warn({ userId: user.id, apiKeyId: apiKey.id, todayPnl, limit },
              "Daily loss limit reached; skipping trade");
            return;
          }
        } catch (err) {
          // If the daily-P&L lookup fails, fail OPEN (don't block the trade)
          // and log — better to execute than to silently miss signals because
          // of an unrelated DB hiccup.
          logger.warn({ err, apiKeyId: apiKey.id }, "Daily-loss check failed; allowing trade");
        }
      }
    }

    // Resolve which symbol to send for THIS user's connected exchange.
    // For strategy-bound webhooks, a Binance key uses `strategy.binanceSymbol`
    // and a Delta key uses `strategy.tradingPair`. If the strategy has no
    // symbol configured for this user's exchange, skip them with a clear
    // failure log so the user understands why no order fired.
    const perKeySymbol = strategyForSymbolMap
      ? resolveSymbolForExchange(apiKey.exchange, strategyForSymbolMap)
      : symbol;
    if (!perKeySymbol) {
      errors++;
      const exLabel = apiKey.exchange === "binance_futures" ? "Binance USD-M Futures" : apiKey.exchange;
      const msg = `Strategy "${strategyName ?? "—"}" is not configured for ${exLabel}. Ask the admin to set the Binance symbol on this strategy.`;
      logger.warn({ userId: user.id, strategyId, exchange: apiKey.exchange }, msg);
      try {
        await db.insert(tradeLogsTable).values({
          userId: user.id,
          strategyId,
          symbol,
          action,
          quantity: (quantity || 1).toString(),
          price: price?.toString() || null,
          status: "failed",
          errorMessage: msg,
          algorithm: algorithm || null,
          exchange: apiKey.exchange,
        });
      } catch { /* logging failure is non-fatal */ }
      return;
    }

    try {
      const decryptedKey = decrypt(apiKey.encryptedApiKey);
      const decryptedSecret = decrypt(apiKey.encryptedApiSecret);

      // Resolution order: per-account override (apiKey.tradeQuantity) →
      // per-user default (legacy users.tradeQuantity * multiplier) →
      // strategy default. Per-account is the FINAL number, no multiplier
      // stacking — each connected account funds independently.
      const tradeQuantity = (() => {
        const perAccount = apiKey.tradeQuantity != null ? parseFloat(apiKey.tradeQuantity) : NaN;
        if (Number.isFinite(perAccount) && perAccount > 0) return perAccount;
        const userQty = parseFloat(user.tradeQuantity ?? strategyDefaultQuantity) || parseFloat(strategyDefaultQuantity) || 1;
        const multiplier = user.tradeMultiplier ?? 1;
        return userQty * multiplier;
      })();

      // Idempotency key: scoped per (signal-content, user, apiKey). We hash
      // strategy + action + symbol + qty + price + algo so a TradingView
      // retry of the same alert always produces the same client_order_id —
      // the exchange will reject the duplicate even if our in-memory dedup
      // cache has been evicted (process restart, > DEDUP_TTL_MS, etc.).
      // Legitimate back-to-back signals differ on at least one field
      // (typically action or quantity), so they get distinct ids.
      const sigKey = dedupKey([strategyId ?? "legacy", action, symbol, quantity ?? "", price ?? "", algorithm ?? ""]);
      let sigHash = 0;
      for (let i = 0; i < sigKey.length; i++) sigHash = ((sigHash << 5) - sigHash + sigKey.charCodeAt(i)) | 0;
      const clientOrderId = `s${(sigHash >>> 0).toString(36)}-u${user.id}-k${apiKey.id}`;

      const result = await withRetry(
        async () => {
          const r = await placeExchangeOrder(
            apiKey.exchange,
            decryptedKey,
            decryptedSecret,
            perKeySymbol,
            action as "buy" | "sell",
            tradeQuantity,
            {
              // Always market unless caller explicitly passes a limit price.
              // The `price` field from the alert is purely for tracking now —
              // never used to construct a limit order.
              clientOrderId,
              reduceOnly,
            },
          );
          // The adapters convert network/5xx/rate-limit errors into
          // { success: false, message } objects rather than throwing. To make
          // `withRetry` actually retry transient failures, re-throw a tagged
          // error here when the message looks transient. Hard rejections
          // (insufficient balance, auth, bad symbol) propagate as-is.
          if (!r.success && isTransientFailure(r.message)) {
            const e = new Error(r.message) as Error & { __soft?: typeof r };
            e.__soft = r;
            throw e;
          }
          return r;
        },
        {
          attempts: TRADE_RETRY_ATTEMPTS,
          baseDelayMs: TRADE_RETRY_BASE_MS,
          isRetryable: (err) => {
            const msg = err instanceof Error ? err.message : String(err);
            return isTransientFailure(msg);
          },
        },
      ).catch((err: Error & { __soft?: { success: false; message: string } }) => {
        // withRetry exhausted attempts on a transient soft failure — surface
        // the original soft-failure shape so logging stays uniform.
        if (err.__soft) return err.__soft;
        // withRetry exhausted attempts — surface a soft-failure result so
        // downstream logging / notifications continue uniformly.
        return {
          success: false as const,
          message: err instanceof Error ? err.message : "Unknown error after retries",
        };
      });

      const elapsedMs = Date.now() - userT0;
      const totalLatencyMs = Date.now() - receivedAt;

      // Prefer the actual Delta fill price for the trade log, fall back to
      // the alert's tracking price. This way the Trade Logs UI shows the
      // price the user *actually* traded at, not just what TradingView saw.
      const loggedPrice = ("fillPrice" in result && typeof result.fillPrice === "number" && result.fillPrice > 0)
        ? result.fillPrice
        : price;

      // IMPORTANT: log/notify with the symbol that was actually sent to the
      // exchange (perKeySymbol) — for Binance subscribers this is the Binance
      // symbol (e.g. ETHUSDT) rather than the Delta-style `symbol` (e.g. ETHUSD).
      // Otherwise per-symbol audit/performance views would be wrong.
      await db.insert(tradeLogsTable).values({
        userId: user.id,
        strategyId,
        symbol: perKeySymbol,
        action,
        quantity: tradeQuantity.toString(),
        price: loggedPrice?.toString() || null,
        status: result.success ? "success" : "failed",
        errorMessage: result.success ? null : result.message,
        algorithm: algorithm || user.selectedAlgorithm || null,
        exchange: apiKey.exchange,
        rawResponse: ("rawResponse" in result ? result.rawResponse : null) || null,
      });

      const tradeStatus = result.success ? "success" : "failed";

      // Notification delivery MUST NOT affect trade-execution accounting.
      // A failure to insert the notification row (DB hiccup, etc.) used to
      // bubble up into the surrounding try/catch and mark the trade as
      // failed even when the exchange order had succeeded — corrupting the
      // user's PnL view. Swallow + log instead.
      try {
        await pushNotification(user.id, {
          type: "trade_executed",
          strategyName,
          symbol: perKeySymbol,
          action,
          status: tradeStatus,
          quantity: tradeQuantity.toString(),
          timestamp: new Date().toISOString(),
          strategyId,
        });
      } catch (notifErr) {
        logger.warn(
          { userId: user.id, err: notifErr instanceof Error ? notifErr.message : String(notifErr) },
          "pushNotification failed (non-fatal, trade outcome unchanged)",
        );
      }

      if (result.success) {
        tradesExecuted++;
        logger.info(
          { userId: user.id, exchange: apiKey.exchange, symbol: perKeySymbol, action, elapsed_ms: elapsedMs, latency_ms: totalLatencyMs },
          "Trade executed successfully",
        );

        // Prefer the actual fill price reported by Delta over the (often
        // missing) price from the TradingView alert. Market-order alerts
        // typically omit `price` entirely, and using `undefined` here would
        // cause `upsertTradeFromExecution` to skip recording the trade —
        // leaving the user's performance page permanently empty.
        const trackedPrice =
          ("fillPrice" in result && typeof result.fillPrice === "number" && result.fillPrice > 0)
            ? result.fillPrice
            : price;

        // Track round-trip trade for strategy performance metrics.
        // Failures inside this helper are logged internally and never thrown.
        await upsertTradeFromExecution({
          userId: user.id,
          strategyId,
          // apiKey is the joined row from api_keys for this fan-out iteration;
          // including apiKey.id keeps each connected account's position ledger
          // independent so concurrent fills don't corrupt each other.
          apiKeyId: apiKey.id ?? null,
          // Position ledger is per-account, so we record the actual exchange
          // symbol — not the Delta-style alias — to keep symbol joins/grouping
          // correct on the Binance side.
          symbol: perKeySymbol,
          action: action as "buy" | "sell",
          quantity: tradeQuantity,
          price: trackedPrice,
          exchange: apiKey.exchange,
        });
      } else {
        errors++;
        logger.error(
          { userId: user.id, exchange: apiKey.exchange, symbol: perKeySymbol, action, elapsed_ms: elapsedMs, latency_ms: totalLatencyMs, error: result.message },
          "Trade execution failed (after retries)",
        );
      }
    } catch (err) {
      errors++;
      const elapsedMs = Date.now() - userT0;
      logger.error(
        { err, userId: user.id, exchange: apiKey.exchange, elapsed_ms: elapsedMs, latency_ms: Date.now() - receivedAt },
        "Unexpected error during trade execution",
      );

      await db.insert(tradeLogsTable).values({
        userId: user.id,
        strategyId,
        symbol: perKeySymbol ?? symbol,
        action,
        quantity: (quantity || 1).toString(),
        price: price?.toString() || null,
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown error",
        algorithm: algorithm || null,
        // Use the user's actual exchange — previously hardcoded to
        // delta_exchange, which mislabeled Binance failures.
        exchange: apiKey.exchange,
      });

      await pushNotification(user.id, {
        type: "trade_executed",
        strategyName,
        symbol: perKeySymbol ?? symbol,
        action,
        status: "failed",
        quantity: (quantity || 1).toString(),
        timestamp: new Date().toISOString(),
        strategyId,
      });
    }
  });

  await Promise.allSettled(tradePromises);

  await db
    .update(webhookLogsTable)
    .set({ usersProcessed: activeUsers.length, tradesExecuted, errors })
    .where(eq(webhookLogsTable.id, webhookLogId));

  logger.info(
    {
      webhookLogId,
      strategyId,
      symbol,
      action,
      users: activeUsers.length,
      tradesExecuted,
      errors,
      total_ms: Date.now() - receivedAt,
    },
    "Trade batch complete",
  );

  return { tradesExecuted, errors };
}

router.post("/webhook/tradingview", async (req, res): Promise<void> => {
  const receivedAt = Date.now();

  // Refuse the legacy endpoint entirely if no WEBHOOK_SECRET is configured.
  // We will NOT silently fall back to a guessable default — all callers
  // should migrate to the per-strategy /webhook/tradingview/:slug endpoint
  // which carries its own random per-strategy secret stored in the DB.
  if (!WEBHOOK_SECRET) {
    res.status(503).json({
      error: "Legacy webhook disabled",
      message:
        "WEBHOOK_SECRET is not configured. Use the per-strategy webhook URL shown in the Strategies admin UI.",
    });
    return;
  }

  const normalised = normalisePayload(req.body);

  const parsed = TradingViewWebhookBody.safeParse(normalised);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message, raw: req.body }, "Invalid webhook payload");
    await logRejectedWebhook({
      strategyId: null,
      body: req.body,
      reason: `Invalid payload: ${parsed.error.message}`,
    });
    res.status(400).json({ error: "Invalid payload", message: parsed.error.message });
    return;
  }

  const { secret, action, symbol, price, quantity, algorithm } = parsed.data;

  if (secret !== WEBHOOK_SECRET) {
    req.log.warn("Webhook received with invalid secret");
    await logRejectedWebhook({ strategyId: null, body: req.body, reason: "Invalid webhook secret" });
    res.status(403).json({ error: "Invalid secret", message: "Webhook secret is invalid" });
    return;
  }

  req.log.info({ action, symbol, algorithm }, "TradingView webhook received (legacy)");

  const [webhookLog] = await db
    .insert(webhookLogsTable)
    .values({
      action,
      symbol,
      price: price?.toString() || null,
      algorithm: algorithm || null,
      rawPayload: sanitizePayload(req.body as Record<string, unknown>),
      usersProcessed: 0,
      tradesExecuted: 0,
      errors: 0,
    })
    .returning();

  // Acknowledge TradingView immediately — actual exchange calls happen in the
  // background. This keeps webhook response time consistently <100ms even
  // when fanning out to 100+ users.
  res.status(202).json({
    received: true,
    webhookLogId: webhookLog.id,
    queued: true,
    receivedInMs: Date.now() - receivedAt,
    message: "Webhook accepted; trades dispatching in background",
  });

  enqueueTradeBatch(`legacy:${webhookLog.id}`, async () => {
    const activeUsers = await db
      .select({ user: usersTable, apiKey: apiKeysTable })
      .from(usersTable)
      .innerJoin(apiKeysTable, eq(apiKeysTable.userId, usersTable.id))
      .where(and(
        eq(usersTable.tradingEnabled, true),
        eq(usersTable.isSubscribed, true),
        eq(usersTable.isBanned, false),
        // Defence-in-depth: skip if subscription end date has passed even if
        // the isSubscribed flag hasn't been flipped by the expiry cron yet.
        or(isNull(usersTable.subscriptionExpiresAt), gt(usersTable.subscriptionExpiresAt, sql`NOW()`)),
      ));

    await executeTradesForUsers(
      activeUsers, symbol, action, quantity, price, algorithm, webhookLog.id, null, "1", null, receivedAt,
    );
  });
});

router.post("/webhook/tradingview/:strategySlug", async (req, res): Promise<void> => {
  const receivedAt = Date.now();
  const { strategySlug } = req.params as { strategySlug: string };

  const [strategy] = await db
    .select()
    .from(strategiesTable)
    .where(eq(strategiesTable.slug, strategySlug))
    .limit(1);

  if (!strategy) {
    await logRejectedWebhook({ strategyId: null, body: req.body, reason: `Unknown strategy slug: ${strategySlug}` });
    res.status(404).json({ error: "Strategy not found", message: `No strategy with slug: ${strategySlug}` });
    return;
  }

  if (!strategy.isActive) {
    await logRejectedWebhook({ strategyId: strategy.id, body: req.body, reason: "Strategy is paused (isActive=false)" });
    res.status(403).json({ error: "Strategy inactive", message: "This strategy is not accepting signals" });
    return;
  }

  // Determine whether this signal is an ENTRY or an EXIT. We try, in order:
  //
  //   1. `position_size` field — the recommended TradingView placeholder
  //      `{{strategy.market_position_size}}` resolves to the position size
  //      AFTER the order. 0 ⇒ exit, non-zero ⇒ entry. This is the only
  //      reliable signal when the alert action is the plain `buy`/`sell`
  //      that `{{strategy.order.action}}` produces.
  //   2. Fall back to inspecting the raw action token for explicit verbs
  //      like `exit_long`, `close`, `tp`, `sl`, etc. — for users on older
  //      Pine scripts that emit the verb directly.
  //   3. If neither yields an answer, intent is `null` (unknown) and the
  //      conservative path below treats it as in-position.
  const rawBody = (req.body ?? {}) as Record<string, unknown>;
  const positionSizeRaw = rawBody.position_size ?? rawBody.market_position_size ?? rawBody.position;
  const positionSizeIntent = parsePositionSizeIntent(positionSizeRaw);
  const rawActionToken = rawBody.action ?? rawBody.side ?? rawBody.direction ?? rawBody.order_action ?? rawBody.signal;
  const signalIntent: "entry" | "exit" | null =
    positionSizeIntent ?? detectSignalIntent(rawActionToken);

  const normalised = normalisePayload(req.body);
  const parsed = TradingViewWebhookBody.safeParse(normalised);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message, raw: req.body }, "Invalid webhook payload");
    await logRejectedWebhook({
      strategyId: strategy.id,
      body: req.body,
      reason: `Invalid payload: ${parsed.error.message}`,
    });
    res.status(400).json({ error: "Invalid payload", message: parsed.error.message });
    return;
  }

  const { secret, action, symbol, price, quantity, algorithm } = parsed.data;

  if (secret !== strategy.webhookSecret) {
    req.log.warn({ strategySlug }, "Webhook received with invalid secret");
    await logRejectedWebhook({ strategyId: strategy.id, body: req.body, reason: "Invalid webhook secret" });
    res.status(403).json({ error: "Invalid secret", message: "Webhook secret is invalid" });
    return;
  }

  req.log.info({ action, symbol, strategySlug }, "TradingView strategy webhook received");

  // Cross-request idempotency: TradingView retries the same alert on network
  // hiccups. If we've seen the same (strategy, action, symbol, qty, price,
  // algo) combo within DEDUP_TTL_MS, ack the original log id and skip
  // fan-out so we never place a duplicate order.
  const now = Date.now();
  pruneDedupCache(now);
  const dKey = dedupKey([strategy.id, action, symbol, quantity ?? "", price ?? "", algorithm ?? ""]);
  const existing = recentWebhookDedup.get(dKey);
  if (existing && existing.expiresAt > now) {
    req.log.warn({ strategySlug, dedupOf: existing.webhookLogId }, "Duplicate webhook suppressed");
    res.status(202).json({
      received: true,
      webhookLogId: existing.webhookLogId,
      queued: false,
      duplicate: true,
      strategy: strategy.slug,
      receivedInMs: Date.now() - receivedAt,
      message: `Duplicate of webhook ${existing.webhookLogId}; suppressed to prevent re-execution`,
    });
    return;
  }

  const [webhookLog] = await db
    .insert(webhookLogsTable)
    .values({
      strategyId: strategy.id,
      action,
      symbol,
      price: price?.toString() || null,
      algorithm: algorithm || null,
      rawPayload: sanitizePayload(req.body as Record<string, unknown>),
      usersProcessed: 0,
      tradesExecuted: 0,
      errors: 0,
    })
    .returning();

  recentWebhookDedup.set(dKey, { webhookLogId: webhookLog.id, expiresAt: now + DEDUP_TTL_MS });

  // Respond immediately — the heavy work (DB join + N exchange calls) runs
  // on the next event-loop tick after this response is flushed.
  res.status(202).json({
    received: true,
    webhookLogId: webhookLog.id,
    queued: true,
    strategy: strategy.slug,
    receivedInMs: Date.now() - receivedAt,
    message: `Webhook accepted for "${strategy.name}"; trades dispatching in background`,
  });

  enqueueTradeBatch(`strategy:${strategy.slug}:${webhookLog.id}`, async () => {
    // Mid-trade safety gate atomic step: lock the strategy row, decide the
    // new position state, write it, and query subscribers — all in ONE
    // transaction. The matching `FOR UPDATE` lock in `POST /strategies/:id/
    // subscribe` prevents a new sub from being inserted with stale state
    // between us reading the strategy and updating it. Without this lock
    // it's possible for a subscribe to land with `pendingEntry=false` even
    // though the strategy is mid-trade.
    //
    // The `subscribedUsers` query is intentionally inside the same txn so
    // it sees the new subscription's `pendingEntry` value consistent with
    // what was decided under the lock.
    const subscribedUsers = await db.transaction(async (tx) => {
      // Take the lock first.
      await tx.execute(sql`SELECT 1 FROM strategies WHERE id = ${strategy.id} FOR UPDATE`);

      // Decide whether the strategy still has an open position after this
      // signal. Explicit "exit/close" intent → flat. Anything else
      // (explicit entry, or unknown plain buy/sell) → in-position. Plain
      // buy/sell is treated as in-position because we genuinely cannot
      // distinguish "buy to open" from "buy to close" from the normalised
      // payload — the safe default for new joiners is to assume the
      // strategy is mid-trade.
      const newOpen = signalIntent === "exit" ? false : true;

      await tx
        .update(strategiesTable)
        .set({
          lastSignalAction: action,
          lastSignalAt: new Date(),
          hasOpenPosition: newOpen,
        })
        .where(eq(strategiesTable.id, strategy.id));

      // Auto-release the mid-trade safety gate. When this signal takes the
      // strategy flat (newOpen=false, i.e. an explicit exit), every pending
      // subscriber on this strategy is cleared inside the same lock. The
      // very next entry signal will then dispatch to them automatically —
      // no manual "Start now" required in the normal cycle.
      //
      // We do NOT execute trades for the just-released subs on THIS exit
      // signal: there's no position on the exchange to close, and the user
      // never entered. They join cleanly on the next entry.
      if (!newOpen) {
        await tx
          .update(userStrategiesTable)
          .set({ pendingEntry: false, pendingReason: null })
          .where(
            and(
              eq(userStrategiesTable.strategyId, strategy.id),
              eq(userStrategiesTable.pendingEntry, true),
            ),
          );
      }

      // Per-account fan-out: each (user, apiKey) pair explicitly subscribed
      // to this strategy gets one order. Pending subs are filtered out
      // here — see the subscribe endpoint for how `pendingEntry` is set.
      //
      // Final-exit exemption: when the incoming signal is an explicit EXIT,
      // we deliberately drop the active-subscription gate. The reason: if a
      // user's plan lapsed while they were mid-trade, the bot still opened
      // a real leveraged position on their exchange. Skipping the close
      // would strand them with that position. Their entry signals are
      // already gated by isSubscribed (so no NEW positions get opened
      // post-expiry), but we must always honour the close.
      const conditions = [
        eq(userStrategiesTable.strategyId, strategy.id),
        eq(userStrategiesTable.pendingEntry, false),
        eq(usersTable.tradingEnabled, true),
        eq(usersTable.isBanned, false),
      ];
      if (signalIntent !== "exit") {
        conditions.push(eq(usersTable.isSubscribed, true));
        conditions.push(
          or(isNull(usersTable.subscriptionExpiresAt), gt(usersTable.subscriptionExpiresAt, sql`NOW()`))!,
        );
      }
      return tx
        .select({ user: usersTable, apiKey: apiKeysTable })
        .from(userStrategiesTable)
        .innerJoin(apiKeysTable, eq(apiKeysTable.id, userStrategiesTable.apiKeyId))
        .innerJoin(usersTable, eq(usersTable.id, userStrategiesTable.userId))
        .where(and(...conditions));
    });

    // For explicit exit signals we send reduce_only so the order can only
    // CLOSE an existing position. This protects against two bad scenarios:
    //   1. The watchdog auto-flatted just before us — without reduce_only
    //      our follow-up close would open an opposite-side position.
    //   2. The user closed manually on the exchange — same problem.
    // Plain buy/sell signals (intent unknown) keep the existing behaviour.
    await executeTradesForUsers(
      subscribedUsers,
      symbol,
      action,
      quantity,
      price,
      algorithm,
      webhookLog.id,
      strategy.id,
      strategy.defaultQuantity,
      strategy.name,
      receivedAt,
      signalIntent === "exit",
      { tradingPair: strategy.tradingPair, binanceSymbol: strategy.binanceSymbol, baseAsset: strategy.baseAsset },
    );
  });
});

export default router;
