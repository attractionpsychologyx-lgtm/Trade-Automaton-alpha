import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, plansTable } from "@workspace/db";
import { ActivateSubscriptionBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/plans", async (_req, res): Promise<void> => {
  const plans = await db
    .select()
    .from(plansTable)
    .where(eq(plansTable.isActive, true))
    .orderBy(plansTable.priceMonthly);
  res.json(plans);
});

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

  const { plan: planSlug } = parsed.data;

  const [plan] = await db
    .select()
    .from(plansTable)
    .where(eq(plansTable.slug, planSlug))
    .limit(1);

  const durationDays = plan?.durationDays ?? 30;

  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setDate(expiresAt.getDate() + durationDays);

  const [user] = await db
    .update(usersTable)
    .set({
      isSubscribed: true,
      subscriptionPlan: planSlug,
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
