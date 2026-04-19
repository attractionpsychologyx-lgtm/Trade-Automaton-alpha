import { eq, and, sql } from "drizzle-orm";
import { db, paymentsTable, usersTable, couponsTable } from "@workspace/db";
import { sendPaymentInvoiceEmail } from "../emailService";
import { logger } from "../logger";

export async function activatePayment(invoiceNumber: string, providerRef?: string): Promise<{ activated: boolean; reason?: string }> {
  // Atomic claim: only the first caller that flips pending → approved gets to apply side effects.
  const claimed = await db.update(paymentsTable).set({
    status: "approved",
    transactionId: providerRef ?? sql`${paymentsTable.transactionId}`,
    adminNote: "Auto-approved via gateway webhook",
  }).where(and(
    eq(paymentsTable.invoiceNumber, invoiceNumber),
    eq(paymentsTable.status, "pending"),
  )).returning();

  if (claimed.length === 0) {
    const [existing] = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceNumber, invoiceNumber));
    if (!existing) return { activated: false, reason: "payment_not_found" };
    return { activated: false, reason: `already_${existing.status}` };
  }

  const payment = claimed[0];
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + payment.subscriptionDays);

  await db.update(usersTable).set({
    isSubscribed: true,
    subscriptionPlan: payment.planName.toLowerCase(),
    subscriptionActivatedAt: new Date(),
    subscriptionExpiresAt: expiresAt,
  }).where(eq(usersTable.id, payment.userId));

  if (payment.couponCode) {
    await db.update(couponsTable)
      .set({ usedCount: sql`${couponsTable.usedCount} + 1` })
      .where(eq(couponsTable.code, payment.couponCode));
  }

  // Send invoice / receipt email. Failures here must never roll back the
  // activation — the subscription is already live in the DB. Run async (no
  // await) so payment webhooks return promptly.
  void (async () => {
    try {
      const [user] = await db.select().from(usersTable).where(eq(usersTable.id, payment.userId));
      if (!user?.email) {
        logger.warn({ userId: payment.userId, invoice: invoiceNumber }, "No email on user — skipping invoice email");
        return;
      }
      const result = await sendPaymentInvoiceEmail({
        toEmail: user.email,
        toName: user.fullName || user.email,
        invoiceNumber: payment.invoiceNumber,
        planName: payment.planName,
        amount: payment.amount,
        currency: payment.currency,
        paymentType: payment.paymentType,
        gateway: payment.gateway,
        transactionId: payment.transactionId ?? providerRef ?? null,
        subscriptionDays: payment.subscriptionDays,
        subscriptionExpiresAt: expiresAt,
        couponCode: payment.couponCode,
        discountAmount: payment.discountAmount,
        originalAmount: payment.originalAmount,
        paidAt: new Date(),
      });
      if (!result.sent) {
        logger.warn({ invoice: invoiceNumber, reason: result.message }, "Invoice email not sent");
      }
    } catch (err) {
      logger.error({ err, invoice: invoiceNumber }, "Failed to send invoice email");
    }
  })();

  return { activated: true };
}

export async function rejectPayment(invoiceNumber: string, reason: string): Promise<void> {
  const [payment] = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceNumber, invoiceNumber));
  if (!payment || payment.status !== "pending") return;
  await db.update(paymentsTable).set({
    status: "rejected",
    adminNote: `Rejected by gateway: ${reason}`,
  }).where(eq(paymentsTable.id, payment.id));
}
