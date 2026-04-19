import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable } from "@workspace/db";
import { EnableTradingBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/trading/status", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  const [tradeCount] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId));

  const [lastTrade] = await db
    .select({ createdAt: tradeLogsTable.createdAt })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId))
    .orderBy(tradeLogsTable.createdAt)
    .limit(1);

  res.json({
    enabled: user.tradingEnabled,
    algorithm: user.selectedAlgorithm || null,
    lastSignalAt: lastTrade?.createdAt || null,
    totalTradesExecuted: tradeCount?.count || 0,
  });
});

router.post("/trading/enable", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const parsed = EnableTradingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", message: parsed.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));

  if (!user.isSubscribed) {
    res.status(400).json({ error: "Subscription required", message: "You must have an active subscription to enable trading" });
    return;
  }

  const [apiKey] = await db.select().from(apiKeysTable).where(eq(apiKeysTable.userId, userId));
  if (!apiKey) {
    res.status(400).json({ error: "API keys required", message: "You must add your Delta Exchange API keys before enabling trading" });
    return;
  }

  const [updatedUser] = await db
    .update(usersTable)
    .set({
      tradingEnabled: true,
      selectedAlgorithm: parsed.data.algorithm,
    })
    .where(eq(usersTable.id, userId))
    .returning();

  const [tradeCount] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId));

  res.json({
    enabled: updatedUser.tradingEnabled,
    algorithm: updatedUser.selectedAlgorithm || null,
    lastSignalAt: null,
    totalTradesExecuted: tradeCount?.count || 0,
  });
});

router.post("/trading/disable", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [updatedUser] = await db
    .update(usersTable)
    .set({ tradingEnabled: false })
    .where(eq(usersTable.id, userId))
    .returning();

  const [tradeCount] = await db
    .select({ count: count() })
    .from(tradeLogsTable)
    .where(eq(tradeLogsTable.userId, userId));

  res.json({
    enabled: updatedUser.tradingEnabled,
    algorithm: updatedUser.selectedAlgorithm || null,
    lastSignalAt: null,
    totalTradesExecuted: tradeCount?.count || 0,
  });
});

export default router;
