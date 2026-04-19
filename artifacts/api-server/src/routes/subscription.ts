import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { ActivateSubscriptionBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/subscription", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  res.json({
    isSubscribed: user.isSubscribed,
    plan: user.subscriptionPlan || null,
    expiresAt: user.subscriptionExpiresAt || null,
    activatedAt: user.subscriptionActivatedAt || null,
  });
});

router.post("/subscription", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const parsed = ActivateSubscriptionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid plan", message: parsed.error.message });
    return;
  }

  const { plan } = parsed.data;

  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setMonth(expiresAt.getMonth() + 1);

  const [user] = await db
    .update(usersTable)
    .set({
      isSubscribed: true,
      subscriptionPlan: plan,
      subscriptionActivatedAt: now,
      subscriptionExpiresAt: expiresAt,
    })
    .where(eq(usersTable.id, userId))
    .returning();

  res.json({
    isSubscribed: user.isSubscribed,
    plan: user.subscriptionPlan,
    expiresAt: user.subscriptionExpiresAt,
    activatedAt: user.subscriptionActivatedAt,
  });
});

router.post("/subscription/cancel", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [user] = await db
    .update(usersTable)
    .set({
      isSubscribed: false,
      tradingEnabled: false,
      selectedAlgorithm: null,
    })
    .where(eq(usersTable.id, userId))
    .returning();

  res.json({
    isSubscribed: user.isSubscribed,
    plan: null,
    expiresAt: null,
    activatedAt: null,
  });
});

export default router;
