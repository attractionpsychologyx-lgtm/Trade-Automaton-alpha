import { Router, type IRouter } from "express";
import { eq, count, desc } from "drizzle-orm";
import { db, tradeLogsTable, webhookLogsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { GetTradeLogsQueryParams, GetWebhookLogsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/logs/trades", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const parsed = GetTradeLogsQueryParams.safeParse(req.query);
  const page = parsed.success ? (parsed.data.page || 1) : 1;
  const limit = parsed.success ? (parsed.data.limit || 20) : 20;
  const offset = (page - 1) * limit;

  const [totalResult] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId));

  const trades = await db
    .select()
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId))
    .orderBy(desc(tradeLogsTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json({
    trades: trades.map(t => ({
      id: t.id,
      userId: t.userId,
      strategyId: t.strategyId,
      symbol: t.symbol,
      action: t.action,
      quantity: t.quantity,
      price: t.price,
      status: t.status,
      errorMessage: t.errorMessage,
      algorithm: t.algorithm,
      exchange: t.exchange,
      createdAt: t.createdAt,
    })),
    total: totalResult?.count || 0,
    page,
    limit,
  });
});

router.get("/logs/webhooks", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetWebhookLogsQueryParams.safeParse(req.query);
  const page = parsed.success ? (parsed.data.page || 1) : 1;
  const limit = parsed.success ? (parsed.data.limit || 20) : 20;
  const offset = (page - 1) * limit;

  const [totalResult] = await db
    .select({ count: count() })
    .from(webhookLogsTable);

  const webhooks = await db
    .select()
    .from(webhookLogsTable)
    .orderBy(desc(webhookLogsTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json({
    webhooks: webhooks.map(w => ({
      id: w.id,
      strategyId: w.strategyId,
      action: w.action,
      symbol: w.symbol,
      price: w.price,
      algorithm: w.algorithm,
      usersProcessed: w.usersProcessed,
      tradesExecuted: w.tradesExecuted,
      errors: w.errors,
      rawPayload: w.rawPayload,
      createdAt: w.createdAt,
    })),
    total: totalResult?.count || 0,
    page,
    limit,
  });
});

export default router;
