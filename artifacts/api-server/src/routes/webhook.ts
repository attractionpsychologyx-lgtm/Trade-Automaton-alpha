import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable, webhookLogsTable, strategiesTable, userStrategiesTable } from "@workspace/db";
import { TradingViewWebhookBody } from "@workspace/api-zod";
import { decrypt } from "../lib/crypto";
import { placeDeltaOrder } from "../lib/deltaExchange";
import { logger } from "../lib/logger";
import { pushNotification } from "../lib/notificationService";
import { upsertTradeFromExecution } from "../lib/performance";

const router: IRouter = Router();

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || process.env.SESSION_SECRET || "webhook-secret";

function sanitizePayload(body: Record<string, unknown>): string {
  const { secret: _secret, ...rest } = body;
  return JSON.stringify(rest);
}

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
  strategyName: string | null = null
): Promise<{ tradesExecuted: number; errors: number }> {
  let tradesExecuted = 0;
  let errors = 0;

  const tradePromises = activeUsers.map(async ({ user, apiKey }) => {
    try {
      const decryptedKey = decrypt(apiKey.encryptedApiKey);
      const decryptedSecret = decrypt(apiKey.encryptedApiSecret);

      const userQty = parseFloat(user.tradeQuantity ?? strategyDefaultQuantity) || parseFloat(strategyDefaultQuantity) || 1;
      const multiplier = user.tradeMultiplier ?? 1;
      const tradeQuantity = userQty * multiplier;

      const result = await placeDeltaOrder(
        decryptedKey,
        decryptedSecret,
        symbol,
        action as "buy" | "sell",
        tradeQuantity,
        price
      );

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
        rawResponse: result.rawResponse || null,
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
        logger.info({ userId: user.id, symbol, action }, "Trade executed successfully");

        // Track round-trip trade for strategy performance metrics.
        // Failures inside this helper are logged internally and never thrown.
        await upsertTradeFromExecution({
          userId: user.id,
          strategyId,
          symbol,
          action: action as "buy" | "sell",
          quantity: tradeQuantity,
          price,
          exchange: apiKey.exchange,
        });
      } else {
        errors++;
        logger.error({ userId: user.id, symbol, action, error: result.message }, "Trade execution failed");
      }
    } catch (err) {
      errors++;
      logger.error({ err, userId: user.id }, "Unexpected error during trade execution");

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

  return { tradesExecuted, errors };
}

router.post("/webhook/tradingview", async (req, res): Promise<void> => {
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

  const activeUsers = await db
    .select({ user: usersTable, apiKey: apiKeysTable })
    .from(usersTable)
    .innerJoin(apiKeysTable, eq(apiKeysTable.userId, usersTable.id))
    .where(and(eq(usersTable.tradingEnabled, true), eq(usersTable.isSubscribed, true)));

  const { tradesExecuted, errors } = await executeTradesForUsers(
    activeUsers, symbol, action, quantity, price, algorithm, webhookLog.id, null, "1", null
  );

  res.json({
    received: true,
    tradesExecuted,
    errors,
    message: `Webhook processed: ${tradesExecuted} trades executed for ${activeUsers.length} users`,
  });
});

router.post("/webhook/tradingview/:strategySlug", async (req, res): Promise<void> => {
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

  const subscribedUsers = await db
    .select({ user: usersTable, apiKey: apiKeysTable })
    .from(usersTable)
    .innerJoin(apiKeysTable, eq(apiKeysTable.userId, usersTable.id))
    .innerJoin(userStrategiesTable, eq(userStrategiesTable.userId, usersTable.id))
    .where(
      and(
        eq(userStrategiesTable.strategyId, strategy.id),
        eq(usersTable.tradingEnabled, true),
        eq(usersTable.isSubscribed, true)
      )
    );

  const { tradesExecuted, errors } = await executeTradesForUsers(
    subscribedUsers, symbol, action, quantity, price, algorithm, webhookLog.id, strategy.id, strategy.defaultQuantity, strategy.name
  );

  res.json({
    received: true,
    tradesExecuted,
    errors,
    message: `Strategy "${strategy.name}" webhook processed: ${tradesExecuted} trades executed for ${subscribedUsers.length} subscribers`,
  });
});

export default router;
