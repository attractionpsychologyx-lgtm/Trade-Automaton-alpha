import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable, webhookLogsTable } from "@workspace/db";
import { TradingViewWebhookBody } from "@workspace/api-zod";
import { decrypt } from "../lib/crypto";
import { placeDeltaOrder } from "../lib/deltaExchange";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || process.env.SESSION_SECRET || "webhook-secret";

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

  req.log.info({ action, symbol, algorithm }, "TradingView webhook received");

  const webhookLog = await db
    .insert(webhookLogsTable)
    .values({
      action,
      symbol,
      price: price?.toString() || null,
      algorithm: algorithm || null,
      rawPayload: JSON.stringify(req.body),
      usersProcessed: 0,
      tradesExecuted: 0,
      errors: 0,
    })
    .returning();

  const webhookLogId = webhookLog[0].id;

  const activeUsers = await db
    .select({
      user: usersTable,
      apiKey: apiKeysTable,
    })
    .from(usersTable)
    .innerJoin(apiKeysTable, eq(apiKeysTable.userId, usersTable.id))
    .where(
      and(
        eq(usersTable.tradingEnabled, true),
        eq(usersTable.isSubscribed, true)
      )
    );

  let tradesExecuted = 0;
  let errors = 0;

  const tradePromises = activeUsers.map(async ({ user, apiKey }) => {
    try {
      const decryptedKey = decrypt(apiKey.encryptedApiKey);
      const decryptedSecret = decrypt(apiKey.encryptedApiSecret);
      const tradeQuantity = quantity || 1;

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

      if (result.success) {
        tradesExecuted++;
        req.log.info({ userId: user.id, symbol, action }, "Trade executed successfully");
      } else {
        errors++;
        req.log.error({ userId: user.id, symbol, action, error: result.message }, "Trade execution failed");
      }
    } catch (err) {
      errors++;
      logger.error({ err, userId: user.id }, "Unexpected error during trade execution");

      await db.insert(tradeLogsTable).values({
        userId: user.id,
        symbol,
        action,
        quantity: (quantity || 1).toString(),
        price: price?.toString() || null,
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown error",
        algorithm: algorithm || null,
        exchange: "delta_exchange",
      });
    }
  });

  await Promise.allSettled(tradePromises);

  await db
    .update(webhookLogsTable)
    .set({
      usersProcessed: activeUsers.length,
      tradesExecuted,
      errors,
    })
    .where(eq(webhookLogsTable.id, webhookLogId));

  res.json({
    received: true,
    tradesExecuted,
    errors,
    message: `Webhook processed: ${tradesExecuted} trades executed for ${activeUsers.length} users`,
  });
});

export default router;
