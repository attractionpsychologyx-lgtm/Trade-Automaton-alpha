import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable, webhookLogsTable, strategiesTable, userStrategiesTable } from "@workspace/db";
import { TradingViewWebhookBody } from "@workspace/api-zod";
import { decrypt } from "../lib/crypto";
import { placeDeltaOrder } from "../lib/deltaExchange";
import { logger } from "../lib/logger";
import { pushNotification } from "../lib/notificationService";
import { upsertTradeFromExecution } from "../lib/performance";
import { enqueueTradeBatch, isTransientFailure, withRetry } from "../lib/tradeQueue";

const router: IRouter = Router();

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || process.env.SESSION_SECRET || "webhook-secret";

/** Per-trade retry tuning. Kept conservative so we never hammer the exchange. */
const TRADE_RETRY_ATTEMPTS = 3;
const TRADE_RETRY_BASE_MS = 200;

function sanitizePayload(body: Record<string, unknown>): string {
  const { secret: _secret, ...rest } = body;
  return JSON.stringify(rest);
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
): Promise<{ tradesExecuted: number; errors: number }> {
  let tradesExecuted = 0;
  let errors = 0;

  const tradePromises = activeUsers.map(async ({ user, apiKey }) => {
    const userT0 = Date.now();
    try {
      const decryptedKey = decrypt(apiKey.encryptedApiKey);
      const decryptedSecret = decrypt(apiKey.encryptedApiSecret);

      const userQty = parseFloat(user.tradeQuantity ?? strategyDefaultQuantity) || parseFloat(strategyDefaultQuantity) || 1;
      const multiplier = user.tradeMultiplier ?? 1;
      const tradeQuantity = userQty * multiplier;

      const result = await withRetry(
        () => placeDeltaOrder(decryptedKey, decryptedSecret, symbol, action as "buy" | "sell", tradeQuantity, price),
        {
          attempts: TRADE_RETRY_ATTEMPTS,
          baseDelayMs: TRADE_RETRY_BASE_MS,
          // Retry on thrown network errors AND on soft failures whose message
          // looks transient (timeout / 5xx / rate-limit). Hard rejections
          // (insufficient balance, bad symbol, auth) are NOT retried.
          isRetryable: (err) => {
            const msg = err instanceof Error ? err.message : String(err);
            return isTransientFailure(msg);
          },
        },
      ).catch((err) => {
        // withRetry exhausted attempts — surface a soft-failure result so
        // downstream logging / notifications continue uniformly.
        return {
          success: false as const,
          message: err instanceof Error ? err.message : "Unknown error after retries",
        };
      });

      const elapsedMs = Date.now() - userT0;
      const totalLatencyMs = Date.now() - receivedAt;

      await db.insert(tradeLogsTable).values({
        userId: user.id,
        strategyId,
        symbol,
        action,
        quantity: tradeQuantity.toString(),
        price: price?.toString() || null,
        status: result.success ? "success" : "failed",
        errorMessage: result.success ? null : result.message,
        algorithm: algorithm || user.selectedAlgorithm || null,
        exchange: apiKey.exchange,
        rawResponse: ("rawResponse" in result ? result.rawResponse : null) || null,
      });

      const tradeStatus = result.success ? "success" : "failed";

      await pushNotification(user.id, {
        type: "trade_executed",
        strategyName,
        symbol,
        action,
        status: tradeStatus,
        quantity: tradeQuantity.toString(),
        timestamp: new Date().toISOString(),
        strategyId,
      });

      if (result.success) {
        tradesExecuted++;
        logger.info(
          { userId: user.id, symbol, action, elapsed_ms: elapsedMs, latency_ms: totalLatencyMs },
          "Trade executed successfully",
        );

        // Track round-trip trade for strategy performance metrics.
        // Failures inside this helper are logged internally and never thrown.
        await upsertTradeFromExecution({
          userId: user.id,
          strategyId,
          // apiKey is the joined row from api_keys for this fan-out iteration;
          // including apiKey.id keeps each connected account's position ledger
          // independent so concurrent fills don't corrupt each other.
          apiKeyId: apiKey.id ?? null,
          symbol,
          action: action as "buy" | "sell",
          quantity: tradeQuantity,
          price,
          exchange: apiKey.exchange,
        });
      } else {
        errors++;
        logger.error(
          { userId: user.id, symbol, action, elapsed_ms: elapsedMs, latency_ms: totalLatencyMs, error: result.message },
          "Trade execution failed (after retries)",
        );
      }
    } catch (err) {
      errors++;
      const elapsedMs = Date.now() - userT0;
      logger.error(
        { err, userId: user.id, elapsed_ms: elapsedMs, latency_ms: Date.now() - receivedAt },
        "Unexpected error during trade execution",
      );

      await db.insert(tradeLogsTable).values({
        userId: user.id,
        strategyId,
        symbol,
        action,
        quantity: (quantity || 1).toString(),
        price: price?.toString() || null,
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown error",
        algorithm: algorithm || null,
        exchange: "delta_exchange",
      });

      await pushNotification(user.id, {
        type: "trade_executed",
        strategyName,
        symbol,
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

  const parsed = TradingViewWebhookBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid webhook payload");
    res.status(400).json({ error: "Invalid payload", message: parsed.error.message });
    return;
  }

  const { secret, action, symbol, price, quantity, algorithm } = parsed.data;

  if (secret !== WEBHOOK_SECRET) {
    req.log.warn("Webhook received with invalid secret");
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
      .where(and(eq(usersTable.tradingEnabled, true), eq(usersTable.isSubscribed, true)));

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
    res.status(404).json({ error: "Strategy not found", message: `No strategy with slug: ${strategySlug}` });
    return;
  }

  if (!strategy.isActive) {
    res.status(403).json({ error: "Strategy inactive", message: "This strategy is not accepting signals" });
    return;
  }

  const parsed = TradingViewWebhookBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid webhook payload");
    res.status(400).json({ error: "Invalid payload", message: parsed.error.message });
    return;
  }

  const { secret, action, symbol, price, quantity, algorithm } = parsed.data;

  if (secret !== strategy.webhookSecret) {
    req.log.warn({ strategySlug }, "Webhook received with invalid secret");
    res.status(403).json({ error: "Invalid secret", message: "Webhook secret is invalid" });
    return;
  }

  req.log.info({ action, symbol, strategySlug }, "TradingView strategy webhook received");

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
    // Per-account fan-out: each (user, apiKey) pair that is explicitly
    // subscribed to this strategy gets one order. A user with three accounts
    // can have one, two, or three of them subscribed — only the subscribed
    // ones fire. The join is anchored on user_strategies and pulls in the
    // exact apiKey that owns the subscription via apiKeyId.
    const subscribedUsers = await db
      .select({ user: usersTable, apiKey: apiKeysTable })
      .from(userStrategiesTable)
      .innerJoin(apiKeysTable, eq(apiKeysTable.id, userStrategiesTable.apiKeyId))
      .innerJoin(usersTable, eq(usersTable.id, userStrategiesTable.userId))
      .where(
        and(
          eq(userStrategiesTable.strategyId, strategy.id),
          eq(usersTable.tradingEnabled, true),
          eq(usersTable.isSubscribed, true),
        ),
      );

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
    );
  });
});

export default router;
