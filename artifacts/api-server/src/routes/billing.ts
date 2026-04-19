import { Router, type IRouter } from "express";
import { eq, desc, and, sql } from "drizzle-orm";
import { db, usersTable, plansTable, paymentsTable, paymentGatewaysTable } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { randomBytes } from "crypto";

const router: IRouter = Router();

function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `INV-${y}${m}${d}-${rand}`;
}

// ── User: submit offline payment ──────────────────────────────────────────────
router.post("/billing/offline", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).user?.id as number;
  const { planId, gateway, transactionId, proofNotes, currency } = req.body as {
    planId: number;
    gateway: string;
    transactionId?: string;
    proofNotes?: string;
    currency?: string;
  };

  if (!planId || !gateway) {
    res.status(400).json({ error: "planId and gateway are required" });
    return;
  }

  const [offlineSetting] = await db
    .select({ enabled: paymentGatewaysTable.enabled })
    .from(paymentGatewaysTable)
    .where(eq(paymentGatewaysTable.name, "offline_payment"));

  if (offlineSetting && !offlineSetting.enabled) {
    res.status(403).json({ error: "Offline payment is currently disabled by the admin" });
    return;
  }

  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, planId));
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  const cur = currency === "usd" ? "USD" : "INR";
  const amount = cur === "USD" ? plan.priceMonthly : plan.priceInr;

  const invoiceNumber = generateInvoiceNumber();

  const [payment] = await db.insert(paymentsTable).values({
    invoiceNumber,
    userId,
    planId: plan.id,
    planName: plan.name,
    amount: String(amount),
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
  const userId = (req as any).user?.id as number;
  const payments = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.userId, userId))
    .orderBy(desc(paymentsTable.createdAt));

  res.json(payments);
});

// ── User: get single invoice ──────────────────────────────────────────────────
router.get("/billing/invoice/:invoiceNumber", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).user?.id as number;
  const isAdmin = (req as any).user?.isAdmin as boolean;
  const { invoiceNumber } = req.params;

  const [payment] = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.invoiceNumber, invoiceNumber));

  if (!payment) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  if (!isAdmin && payment.userId !== userId) {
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

  await db.update(paymentsTable).set({
    status: "approved",
    adminNote: adminNote || null,
  }).where(eq(paymentsTable.id, id));

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + payment.subscriptionDays);

  await db.update(usersTable).set({
    isSubscribed: true,
    subscriptionPlan: payment.planName.toLowerCase(),
    subscriptionActivatedAt: new Date(),
    subscriptionExpiresAt: expiresAt,
  }).where(eq(usersTable.id, payment.userId));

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
