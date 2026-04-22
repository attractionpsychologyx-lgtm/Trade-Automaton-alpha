import { eq, and, sql } from "drizzle-orm";
import { db, paymentsTable, usersTable, couponsTable } from "@workspace/db";
import {
  sendPaymentInvoiceEmail,
  computeTaxBreakdown,
  getBusinessSettings,
  type TaxBreakdown,
  type BillingSnapshot,
} from "../emailService";
import { logger } from "../logger";

export async function activatePayment(invoiceNumber: string, providerRef?: string): Promise<{ activated: boolean; reason?: string }> {
  // Pre-compute tax BEFORE the atomic claim so the breakdown is written in
  // the same UPDATE that flips status to approved. If we wrote it in a
  // second statement, a crash between the two would leave an approved
  // invoice without its tax breakdown — un-recoverable for compliance.
  //
  // Reading the pending row first is safe: the worst case is two webhooks
  // race here, both compute the same tax, and only one wins the atomic
  // claim below; the loser's tax computation is discarded.
  const [pending] = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceNumber, invoiceNumber));
  if (!pending) return { activated: false, reason: "payment_not_found" };
  if (pending.status !== "pending") return { activated: false, reason: `already_${pending.status}` };

  let tax: TaxBreakdown | null = null;
  let billing: BillingSnapshot | null = null;
  try {
    const business = await getBusinessSettings();
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, pending.userId));
    // Snapshot the user's billing-address state at activation time. Even if
    // they later change their address, this invoice keeps the original.
    if (user) {
      billing = {
        name: user.billingName || user.name,
        address: user.billingAddress,
        city: user.billingCity,
        state: user.userState,
        postalCode: user.billingPostalCode,
        country: user.userCountry,
        email: user.email,
      };
    }
    if (business?.gstEnabled) {
      const paid = Number(pending.amount);
      const rate = Number(business.gstRate ?? 18);
      if (Number.isFinite(paid) && paid > 0 && Number.isFinite(rate) && rate >= 0 && rate <= 100) {
        // IMPORTANT: payment.amount is what the user actually paid (the
        // checkout flows do NOT add tax on top in exclusive-price mode).
        // We therefore must always treat the paid amount as tax-inclusive
        // when reverse-computing the breakdown for the invoice — otherwise
        // invoice "Total" would exceed what was charged, undercollecting
        // tax and producing a non-compliant document.
        tax = computeTaxBreakdown({
          paidAmount: paid,
          gstRate: rate,
          pricesIncludeTax: true,
          businessState: business.placeOfSupply,
          userState: user?.userState ?? null,
          userCountry: user?.userCountry ?? "IN",
        });
        // Sanity check: if the result has any non-finite component, drop
        // the breakdown rather than persist NaN into a NUMERIC column.
        if (!Number.isFinite(tax.taxAmount) || !Number.isFinite(tax.baseAmount) || !Number.isFinite(tax.totalAmount)) {
          logger.warn({ invoice: invoiceNumber, tax }, "Tax breakdown produced non-finite values — dropping");
          tax = null;
        }
      }
    }
  } catch (err) {
    logger.warn({ err, invoice: invoiceNumber }, "Failed to compute tax breakdown — invoice will render without tax");
  }

  // Atomic claim: only the first caller that flips pending → approved gets
  // to apply side effects. Tax + billing snapshots are included so they land
  // atomically with the status flip.
  const claimed = await db.update(paymentsTable).set({
    status: "approved",
    transactionId: providerRef ?? sql`${paymentsTable.transactionId}`,
    adminNote: "Auto-approved via gateway webhook",
    ...(tax ? { taxAmount: String(tax.taxAmount), taxBreakdown: tax } : {}),
    ...(billing ? { billingSnapshot: billing } : {}),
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
    // Reset the expiry-warning state machine so the user can be re-notified
    // next cycle without being silently skipped by the watchdog.
    lastExpiryNoticeStage: null,
    lastExpiryNoticeAt: null,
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
      // Prefer the immutable snapshot we just persisted onto the payment row
      // so that future re-sends/admin-resends always reflect what was true at
      // activation time, even if the user later edits their billing address.
      // Fall back to the freshly-built `billing` object (same value) if for
      // some reason the column is null after the round-trip.
      const billingForEmail =
        (payment.billingSnapshot as BillingSnapshot | null) ?? billing ?? null;
      const result = await sendPaymentInvoiceEmail({
        toEmail: user.email,
        toName: user.name || user.email,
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
        tax,
        billing: billingForEmail,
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
