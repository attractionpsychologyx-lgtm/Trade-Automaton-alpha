import { Router, type IRouter } from "express";
import { eq, desc, and, sql } from "drizzle-orm";
import { db, usersTable, plansTable, paymentsTable, paymentGatewaysTable, couponsTable } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { randomBytes } from "crypto";
import { getProvider, SUPPORTED_GATEWAYS, capturePayPalOrder, activatePayment } from "../lib/payments";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `INV-${y}${m}${d}-${rand}`;
}

// ── Public: list enabled payment gateways (no secrets) ───────────────────────
router.get("/payment-gateways/enabled", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      name: paymentGatewaysTable.name,
      displayName: paymentGatewaysTable.displayName,
      category: paymentGatewaysTable.category,
    })
    .from(paymentGatewaysTable)
    .where(eq(paymentGatewaysTable.enabled, true))
    .orderBy(paymentGatewaysTable.id);
  res.json(rows);
});

// ── User: create gateway checkout (real online payment) ──────────────────────
router.post("/billing/checkout", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId as number;
  const { planId, gateway, currency, couponCode, billing } = req.body as {
    planId: number;
    gateway: string;
    currency?: string;
    couponCode?: string;
    billing?: {
      name?: string;
      address?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };

  if (!planId || !gateway) {
    res.status(400).json({ error: "planId and gateway are required" });
    return;
  }

  // Persist billing details onto the user row BEFORE creating the payment
  // so that activatePayment's snapshot picks them up. We treat any missing
  // field as "no change" — partial updates only.
  if (billing && typeof billing === "object") {
    const patch: Record<string, string> = {};
    if (typeof billing.name === "string" && billing.name.trim()) patch.billingName = billing.name.trim().slice(0, 200);
    if (typeof billing.address === "string" && billing.address.trim()) patch.billingAddress = billing.address.trim().slice(0, 500);
    if (typeof billing.city === "string" && billing.city.trim()) patch.billingCity = billing.city.trim().slice(0, 100);
    if (typeof billing.state === "string" && billing.state.trim()) patch.userState = billing.state.trim().slice(0, 100);
    if (typeof billing.postalCode === "string" && billing.postalCode.trim()) patch.billingPostalCode = billing.postalCode.trim().slice(0, 20);
    if (typeof billing.country === "string" && billing.country.trim()) {
      const c = billing.country.trim().toUpperCase().slice(0, 2);
      if (/^[A-Z]{2}$/.test(c)) patch.userCountry = c;
    }
    if (Object.keys(patch).length > 0) {
      await db.update(usersTable).set(patch).where(eq(usersTable.id, userId));
    }
  }

  const provider = getProvider(gateway);
  if (!provider) {
    res.status(400).json({
      error: `The "${gateway}" gateway is not yet wired up for online checkout. Supported gateways: ${SUPPORTED_GATEWAYS.join(", ")}.`,
    });
    return;
  }

  const [gatewayRow] = await db.select().from(paymentGatewaysTable).where(eq(paymentGatewaysTable.name, gateway));
  if (!gatewayRow || !gatewayRow.enabled) {
    res.status(400).json({ error: "Selected gateway is not enabled" });
    return;
  }
  if (!gatewayRow.apiKey?.trim()) {
    res.status(400).json({ error: "Selected gateway is missing API credentials. Ask admin to configure it." });
    return;
  }

  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, planId));
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  const cur = currency === "usd" ? "USD" : "INR";
  const baseAmount = cur === "USD" ? Number(plan.priceMonthly) : Number(plan.priceInr);

  let finalAmount = baseAmount;
  let discountAmount = 0;
  let appliedCode: string | null = null;

  if (couponCode && couponCode.trim()) {
    const normalized = couponCode.trim().toUpperCase();
    const [coupon] = await db.select().from(couponsTable).where(eq(couponsTable.code, normalized));
    if (!coupon || !coupon.isActive) { res.status(400).json({ error: "Invalid coupon code" }); return; }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) { res.status(400).json({ error: "Coupon has expired" }); return; }
    if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) { res.status(400).json({ error: "Coupon usage limit reached" }); return; }
    if (Array.isArray(coupon.applicablePlanIds) && coupon.applicablePlanIds.length > 0 && !coupon.applicablePlanIds.includes(plan.id)) {
      res.status(400).json({ error: "Coupon not valid for this plan" }); return;
    }
    if (coupon.minAmount && baseAmount < Number(coupon.minAmount)) { res.status(400).json({ error: `Minimum order amount is ${coupon.minAmount}` }); return; }
    const value = Number(coupon.discountValue);
    discountAmount = coupon.discountType === "percent"
      ? Math.min(baseAmount, +(baseAmount * (value / 100)).toFixed(2))
      : Math.min(baseAmount, value);
    finalAmount = +(baseAmount - discountAmount).toFixed(2);
    appliedCode = normalized;
  }

  const invoiceNumber = generateInvoiceNumber();

  const [payment] = await db.insert(paymentsTable).values({
    invoiceNumber,
    userId,
    planId: plan.id,
    planName: plan.name,
    amount: String(finalAmount),
    originalAmount: String(baseAmount),
    discountAmount: discountAmount > 0 ? String(discountAmount) : null,
    couponCode: appliedCode,
    currency: cur,
    paymentType: "online",
    gateway,
    status: "pending",
    subscriptionDays: plan.durationDays,
  }).returning();

  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
  const host = req.get("host") ?? "";
  const baseUrl = `${proto}://${host}`;

  try {
    const result = await provider.createCheckout({
      payment,
      gateway: gatewayRow,
      baseUrl,
      successUrl: gateway === "paypal"
        ? `${baseUrl}/api/billing/paypal/return?invoice=${invoiceNumber}`
        : `${baseUrl}/billing?status=success&invoice=${invoiceNumber}`,
      cancelUrl: `${baseUrl}/billing?status=cancel&invoice=${invoiceNumber}`,
      webhookUrl: `${baseUrl}/api/webhooks/${gateway}`,
    });

    await db.update(paymentsTable).set({
      meta: { providerRedirectUrl: result.redirectUrl },
    }).where(eq(paymentsTable.id, payment.id));

    res.json({ redirectUrl: result.redirectUrl, invoiceNumber });
  } catch (err) {
    logger.error({ err, gateway, invoiceNumber }, "Checkout creation failed");
    await db.update(paymentsTable).set({
      status: "rejected",
      adminNote: `Checkout failed: ${(err as Error).message}`,
    }).where(eq(paymentsTable.id, payment.id));
    res.status(502).json({ error: `Could not create ${gateway} checkout: ${(err as Error).message}` });
  }
});

// ── PayPal return URL (capture order) ────────────────────────────────────────
router.get("/billing/paypal/return", async (req, res): Promise<void> => {
  const queryInvoice = req.query.invoice as string | undefined;
  const orderId = (req.query.token as string | undefined) ?? (req.query.orderID as string | undefined);
  const [gw] = await db.select().from(paymentGatewaysTable).where(eq(paymentGatewaysTable.name, "paypal"));
  if (!gw || !orderId) {
    res.redirect(`/billing?status=cancel&invoice=${queryInvoice ?? ""}`);
    return;
  }
  try {
    const cap = await capturePayPalOrder(gw, orderId);
    // Source of truth for invoice is what PayPal returned (custom_id / reference_id), not the query string.
    const trustedInvoice = cap.invoiceNumber;
    if (!trustedInvoice) {
      logger.warn({ orderId, queryInvoice }, "PayPal capture missing invoice ref");
      res.redirect(`/billing?status=cancel&invoice=${queryInvoice ?? ""}`);
      return;
    }
    if (queryInvoice && queryInvoice !== trustedInvoice) {
      logger.warn({ orderId, queryInvoice, trustedInvoice }, "PayPal invoice mismatch — using PayPal's reference");
    }
    // Verify the payment row belongs to PayPal before activating.
    const [pay] = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceNumber, trustedInvoice));
    if (!pay || pay.gateway !== "paypal") {
      res.redirect(`/billing?status=cancel&invoice=${trustedInvoice}`);
      return;
    }
    if (cap.status === "COMPLETED") {
      await activatePayment(trustedInvoice, orderId);
      res.redirect(`/billing?status=success&invoice=${trustedInvoice}`);
      return;
    }
    res.redirect(`/billing?status=pending&invoice=${trustedInvoice}`);
  } catch (err) {
    logger.error({ err, queryInvoice }, "PayPal capture failed");
    res.redirect(`/billing?status=cancel&invoice=${queryInvoice ?? ""}`);
  }
});

// ── User: submit offline / manual payment (kept for non-online gateways) ─────
router.post("/billing/offline", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId as number;
  const { planId, gateway, transactionId, proofNotes, currency, couponCode, billing } = req.body as {
    planId: number;
    gateway: string;
    transactionId?: string;
    proofNotes?: string;
    currency?: string;
    couponCode?: string;
    billing?: {
      name?: string;
      address?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };

  if (!planId || !gateway) {
    res.status(400).json({ error: "planId and gateway are required" });
    return;
  }

  // Mirror the checkout endpoint: persist any provided billing fields onto
  // the user row so admin-approval will snapshot the correct address.
  if (billing && typeof billing === "object") {
    const patch: Record<string, string> = {};
    if (typeof billing.name === "string" && billing.name.trim()) patch.billingName = billing.name.trim().slice(0, 200);
    if (typeof billing.address === "string" && billing.address.trim()) patch.billingAddress = billing.address.trim().slice(0, 500);
    if (typeof billing.city === "string" && billing.city.trim()) patch.billingCity = billing.city.trim().slice(0, 100);
    if (typeof billing.state === "string" && billing.state.trim()) patch.userState = billing.state.trim().slice(0, 100);
    if (typeof billing.postalCode === "string" && billing.postalCode.trim()) patch.billingPostalCode = billing.postalCode.trim().slice(0, 20);
    if (typeof billing.country === "string" && billing.country.trim()) {
      const c = billing.country.trim().toUpperCase().slice(0, 2);
      if (/^[A-Z]{2}$/.test(c)) patch.userCountry = c;
    }
    if (Object.keys(patch).length > 0) {
      await db.update(usersTable).set(patch).where(eq(usersTable.id, userId));
    }
  }

  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, planId));
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  const cur = currency === "usd" ? "USD" : "INR";
  const baseAmount = cur === "USD" ? Number(plan.priceMonthly) : Number(plan.priceInr);

  let finalAmount = baseAmount;
  let discountAmount = 0;
  let appliedCode: string | null = null;

  if (couponCode && couponCode.trim()) {
    const normalized = couponCode.trim().toUpperCase();
    const [coupon] = await db.select().from(couponsTable).where(eq(couponsTable.code, normalized));

    if (!coupon || !coupon.isActive) {
      res.status(400).json({ error: "Invalid coupon code" });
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
      if (!coupon.applicablePlanIds.includes(plan.id)) {
        res.status(400).json({ error: "Coupon not valid for this plan" });
        return;
      }
    }
    if (coupon.minAmount && baseAmount < Number(coupon.minAmount)) {
      res.status(400).json({ error: `Minimum order amount is ${coupon.minAmount}` });
      return;
    }
    const [userUseRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(paymentsTable)
      .where(and(
        eq(paymentsTable.userId, userId),
        eq(paymentsTable.couponCode, normalized),
        sql`${paymentsTable.status} in ('pending','approved')`,
      ));
    if (coupon.perUserLimit && (userUseRow?.c ?? 0) >= coupon.perUserLimit) {
      res.status(400).json({ error: "You have already used this coupon" });
      return;
    }

    const value = Number(coupon.discountValue);
    discountAmount = coupon.discountType === "percent"
      ? Math.min(baseAmount, +(baseAmount * (value / 100)).toFixed(2))
      : Math.min(baseAmount, value);
    finalAmount = +(baseAmount - discountAmount).toFixed(2);
    appliedCode = normalized;
  }

  const invoiceNumber = generateInvoiceNumber();

  const [payment] = await db.insert(paymentsTable).values({
    invoiceNumber,
    userId,
    planId: plan.id,
    planName: plan.name,
    amount: String(finalAmount),
    originalAmount: String(baseAmount),
    discountAmount: discountAmount > 0 ? String(discountAmount) : null,
    couponCode: appliedCode,
    currency: cur,
    paymentType: "offline",
    gateway,
    status: "pending",
    transactionId: transactionId || null,
    proofNotes: proofNotes || null,
    subscriptionDays: plan.durationDays,
  }).returning();

  res.status(201).json(payment);
});

// ── User: list own payments ───────────────────────────────────────────────────
router.get("/billing/my-payments", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId as number;
  const payments = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.userId, userId))
    .orderBy(desc(paymentsTable.createdAt));

  res.json(payments);
});

// ── User: get single invoice ──────────────────────────────────────────────────
router.get("/billing/invoice/:invoiceNumber", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId as number;
  const { invoiceNumber } = req.params;

  const [payment] = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.invoiceNumber, invoiceNumber));

  if (!payment) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  const [me] = await db.select({ isAdmin: usersTable.isAdmin }).from(usersTable).where(eq(usersTable.id, userId));
  if (!me?.isAdmin && payment.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [user] = await db.select({ name: usersTable.name, email: usersTable.email })
    .from(usersTable).where(eq(usersTable.id, payment.userId));

  res.json({ ...payment, user });
});

// ── Admin: list all payments ──────────────────────────────────────────────────
router.get("/admin/billing", requireAdmin, async (_req, res): Promise<void> => {
  const payments = await db
    .select({
      id: paymentsTable.id,
      invoiceNumber: paymentsTable.invoiceNumber,
      userId: paymentsTable.userId,
      planName: paymentsTable.planName,
      amount: paymentsTable.amount,
      currency: paymentsTable.currency,
      paymentType: paymentsTable.paymentType,
      gateway: paymentsTable.gateway,
      status: paymentsTable.status,
      transactionId: paymentsTable.transactionId,
      proofNotes: paymentsTable.proofNotes,
      adminNote: paymentsTable.adminNote,
      subscriptionDays: paymentsTable.subscriptionDays,
      createdAt: paymentsTable.createdAt,
      userName: usersTable.name,
      userEmail: usersTable.email,
    })
    .from(paymentsTable)
    .leftJoin(usersTable, eq(paymentsTable.userId, usersTable.id))
    .orderBy(desc(paymentsTable.createdAt));

  res.json(payments);
});

// ── Admin: approve payment ────────────────────────────────────────────────────
router.patch("/admin/billing/:id/approve", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { adminNote } = req.body as { adminNote?: string };

  const [payment] = await db.select().from(paymentsTable).where(eq(paymentsTable.id, id));
  if (!payment) {
    res.status(404).json({ error: "Payment not found" });
    return;
  }
  if (payment.status !== "pending") {
    res.status(400).json({ error: "Payment is not pending" });
    return;
  }

  // Persist admin note first (activatePayment overwrites adminNote with its
  // own auto-approval string, but admins may have written context they want
  // preserved on the record). We store the admin note in proofNotes so it
  // survives the centralized approval flow.
  if (adminNote) {
    await db.update(paymentsTable)
      .set({ proofNotes: adminNote })
      .where(eq(paymentsTable.id, id));
  }

  // Route through the centralized activation pipeline so admin-approved
  // payments get the same treatment as gateway webhooks: tax breakdown
  // computed + persisted, user flipped to subscribed, coupon usage bumped,
  // and the tax invoice email sent. Previously the admin path bypassed all
  // of these and silently shipped no invoice.
  const result = await activatePayment(payment.invoiceNumber);
  if (!result.activated) {
    res.status(409).json({ error: result.reason || "Activation failed" });
    return;
  }

  // Overwrite the auto-approval adminNote with the admin's note if provided.
  if (adminNote) {
    await db.update(paymentsTable)
      .set({ adminNote })
      .where(eq(paymentsTable.id, id));
  }

  res.json({ success: true });
});

// ── Admin: reject payment ─────────────────────────────────────────────────────
router.patch("/admin/billing/:id/reject", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { adminNote } = req.body as { adminNote?: string };

  const [payment] = await db.select().from(paymentsTable).where(eq(paymentsTable.id, id));
  if (!payment) {
    res.status(404).json({ error: "Payment not found" });
    return;
  }

  await db.update(paymentsTable).set({
    status: "rejected",
    adminNote: adminNote || null,
  }).where(eq(paymentsTable.id, id));

  res.json({ success: true });
});

export default router;
