import { Router, type IRouter } from "express";
import { eq, desc, and, sql } from "drizzle-orm";
import { db, couponsTable, paymentsTable, plansTable } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function calcDiscount(coupon: typeof couponsTable.$inferSelect, baseAmount: number): number {
  const value = Number(coupon.discountValue);
  if (coupon.discountType === "percent") {
    return Math.min(baseAmount, +(baseAmount * (value / 100)).toFixed(2));
  }
  return Math.min(baseAmount, value);
}

// ── User: validate a coupon for a plan ────────────────────────────────────────
router.post("/coupons/validate", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).user?.id as number;
  const { code, planId, currency } = req.body as { code: string; planId: number; currency?: string };

  if (!code || !planId) {
    res.status(400).json({ error: "code and planId are required" });
    return;
  }

  const normalized = normalizeCode(code);
  const [coupon] = await db.select().from(couponsTable).where(eq(couponsTable.code, normalized));

  if (!coupon || !coupon.isActive) {
    res.status(404).json({ error: "Invalid or inactive coupon code" });
    return;
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: "Coupon has expired" });
    return;
  }

  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    res.status(400).json({ error: "Coupon usage limit reached" });
    return;
  }

  if (Array.isArray(coupon.applicablePlanIds) && coupon.applicablePlanIds.length > 0) {
    if (!coupon.applicablePlanIds.includes(planId)) {
      res.status(400).json({ error: "Coupon is not valid for this plan" });
      return;
    }
  }

  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, planId));
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  const cur = currency === "usd" ? "USD" : "INR";
  const baseAmount = cur === "USD" ? Number(plan.priceMonthly) : Number(plan.priceInr);

  if (coupon.minAmount && baseAmount < Number(coupon.minAmount)) {
    res.status(400).json({ error: `Minimum order amount is ${coupon.minAmount}` });
    return;
  }

  // per-user limit (count user's prior approved/pending uses)
  const [userUseRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(paymentsTable)
    .where(
      and(
        eq(paymentsTable.userId, userId),
        eq(paymentsTable.couponCode, normalized),
        sql`${paymentsTable.status} in ('pending','approved')`,
      ),
    );
  const userUseCount = userUseRow?.c ?? 0;
  if (coupon.perUserLimit && userUseCount >= coupon.perUserLimit) {
    res.status(400).json({ error: "You have already used this coupon" });
    return;
  }

  const discount = calcDiscount(coupon, baseAmount);
  const finalAmount = +(baseAmount - discount).toFixed(2);

  res.json({
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: Number(coupon.discountValue),
    baseAmount,
    discountAmount: discount,
    finalAmount,
    currency: cur,
  });
});

// ── Admin: list all coupons ───────────────────────────────────────────────────
router.get("/admin/coupons", requireAdmin, async (_req, res): Promise<void> => {
  const coupons = await db.select().from(couponsTable).orderBy(desc(couponsTable.createdAt));
  res.json(coupons);
});

// ── Admin: create coupon ──────────────────────────────────────────────────────
router.post("/admin/coupons", requireAdmin, async (req, res): Promise<void> => {
  const {
    code,
    description,
    discountType,
    discountValue,
    maxUses,
    perUserLimit,
    minAmount,
    applicablePlanIds,
    expiresAt,
    isActive,
  } = req.body as {
    code: string;
    description?: string;
    discountType: "percent" | "fixed";
    discountValue: number;
    maxUses?: number | null;
    perUserLimit?: number;
    minAmount?: number | null;
    applicablePlanIds?: number[];
    expiresAt?: string | null;
    isActive?: boolean;
  };

  if (!code || !discountType || discountValue == null) {
    res.status(400).json({ error: "code, discountType and discountValue are required" });
    return;
  }
  if (!["percent", "fixed"].includes(discountType)) {
    res.status(400).json({ error: "discountType must be 'percent' or 'fixed'" });
    return;
  }
  if (discountType === "percent" && (discountValue <= 0 || discountValue > 100)) {
    res.status(400).json({ error: "Percent discount must be between 1 and 100" });
    return;
  }
  if (discountValue < 0) {
    res.status(400).json({ error: "Discount value must be positive" });
    return;
  }

  const normalized = normalizeCode(code);
  const [existing] = await db.select().from(couponsTable).where(eq(couponsTable.code, normalized));
  if (existing) {
    res.status(409).json({ error: "Coupon code already exists" });
    return;
  }

  const [created] = await db.insert(couponsTable).values({
    code: normalized,
    description: description || null,
    discountType,
    discountValue: String(discountValue),
    maxUses: maxUses ?? null,
    perUserLimit: perUserLimit ?? 1,
    minAmount: minAmount != null ? String(minAmount) : null,
    applicablePlanIds: Array.isArray(applicablePlanIds) && applicablePlanIds.length > 0 ? applicablePlanIds : null,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    isActive: isActive ?? true,
  }).returning();

  res.status(201).json(created);
});

// ── Admin: update coupon ──────────────────────────────────────────────────────
router.patch("/admin/coupons/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const body = req.body as Record<string, any>;

  const [existing] = await db.select().from(couponsTable).where(eq(couponsTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Coupon not found" });
    return;
  }

  const update: Record<string, any> = {};
  if (body.code !== undefined) update.code = normalizeCode(body.code);
  if (body.description !== undefined) update.description = body.description || null;
  if (body.discountType !== undefined) update.discountType = body.discountType;
  if (body.discountValue !== undefined) update.discountValue = String(body.discountValue);
  if (body.maxUses !== undefined) update.maxUses = body.maxUses ?? null;
  if (body.perUserLimit !== undefined) update.perUserLimit = body.perUserLimit ?? 1;
  if (body.minAmount !== undefined) update.minAmount = body.minAmount != null ? String(body.minAmount) : null;
  if (body.applicablePlanIds !== undefined) {
    update.applicablePlanIds = Array.isArray(body.applicablePlanIds) && body.applicablePlanIds.length > 0
      ? body.applicablePlanIds : null;
  }
  if (body.expiresAt !== undefined) update.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
  if (body.isActive !== undefined) update.isActive = !!body.isActive;

  const [updated] = await db.update(couponsTable).set(update).where(eq(couponsTable.id, id)).returning();
  res.json(updated);
});

// ── Admin: delete coupon ──────────────────────────────────────────────────────
router.delete("/admin/coupons/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(couponsTable).where(eq(couponsTable.id, id));
  res.json({ success: true });
});

export default router;
