import { Router, type IRouter } from "express";
import { eq, count, and } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable, webhookLogsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const [apiKey] = await db.select().from(apiKeysTable).where(eq(apiKeysTable.userId, userId));

  const [totalTradesResult] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId));

  const [successTradesResult] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(and(eq(tradeLogsTable.userId, userId), eq(tradeLogsTable.status, "success")));

  const [failedTradesResult] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(and(eq(tradeLogsTable.userId, userId), eq(tradeLogsTable.status, "failed")));

  const [webhooksResult] = await db
    .select({ count: count() })
    .from(webhookLogsTable);

  const [lastTrade] = await db
    .select({ createdAt: tradeLogsTable.createdAt })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId))
    .orderBy(desc(tradeLogsTable.createdAt))
    .limit(1);

  res.json({
    totalTrades: totalTradesResult?.count || 0,
    successfulTrades: successTradesResult?.count || 0,
    failedTrades: failedTradesResult?.count || 0,
    totalWebhooksReceived: webhooksResult?.count || 0,
    tradingEnabled: user.tradingEnabled,
    hasApiKey: !!apiKey,
    isSubscribed: user.isSubscribed,
    selectedAlgorithm: user.selectedAlgorithm || null,
    lastTradeAt: lastTrade?.createdAt || null,
  });
});

router.get("/dashboard/recent-activity", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const recentTrades = await db
    .select()
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId))
    .orderBy(desc(tradeLogsTable.createdAt))
    .limit(5);

  const recentWebhooks = await db
    .select()
    .from(webhookLogsTable)
    .orderBy(desc(webhookLogsTable.createdAt))
    .limit(5);

  const activity = [
    ...recentTrades.map(t => ({
      id: `trade-${t.id}`,
      type: "trade" as const,
      title: `${t.action.toUpperCase()} ${t.symbol}`,
      description: `${t.action === "buy" ? "Bought" : "Sold"} ${t.quantity} ${t.symbol}${t.price ? ` at $${t.price}` : " (market)"}`,
      status: t.status,
      createdAt: t.createdAt,
    })),
    ...recentWebhooks.map(w => ({
      id: `webhook-${w.id}`,
      type: "webhook" as const,
      title: `Signal: ${w.action.toUpperCase()} ${w.symbol}`,
      description: `TradingView signal received. ${w.tradesExecuted} trades executed for ${w.usersProcessed} users`,
      status: w.errors > 0 ? "failed" : "success",
      createdAt: w.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  res.json(activity);
});

export default router;
