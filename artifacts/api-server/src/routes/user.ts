import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { UpdateUserProfileBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.put("/user/profile", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const parsed = UpdateUserProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", message: parsed.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.id, userId))
    .returning();

  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    isSubscribed: user.isSubscribed,
    tradingEnabled: user.tradingEnabled,
    selectedAlgorithm: user.selectedAlgorithm,
    createdAt: user.createdAt,
  });
});

router.get("/user/trade-settings", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const [user] = await db
    .select({ tradeQuantity: usersTable.tradeQuantity, tradeMultiplier: usersTable.tradeMultiplier })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  res.json({
    tradeQuantity: parseFloat(user?.tradeQuantity ?? "1"),
    tradeMultiplier: user?.tradeMultiplier ?? 1,
  });
});

router.put("/user/trade-settings", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const body = req.body as { tradeQuantity?: unknown; tradeMultiplier?: unknown };

  const tradeQuantity = Number(body.tradeQuantity);
  const tradeMultiplier = Number(body.tradeMultiplier);

  if (!tradeQuantity || tradeQuantity <= 0 || tradeQuantity > 100000 || !Number.isFinite(tradeQuantity)) {
    res.status(400).json({ error: "Invalid input", message: "tradeQuantity must be a positive number up to 100,000" });
    return;
  }
  if (!tradeMultiplier || !Number.isInteger(tradeMultiplier) || tradeMultiplier < 1 || tradeMultiplier > 100) {
    res.status(400).json({ error: "Invalid input", message: "tradeMultiplier must be an integer between 1 and 100" });
    return;
  }

  await db
    .update(usersTable)
    .set({
      tradeQuantity: tradeQuantity.toString(),
      tradeMultiplier,
    })
    .where(eq(usersTable.id, userId));

  res.json({
    tradeQuantity,
    tradeMultiplier,
    effectiveQuantity: tradeQuantity * tradeMultiplier,
  });
});

export default router;
