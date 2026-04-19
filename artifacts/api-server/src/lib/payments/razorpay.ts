import crypto from "crypto";
import type { PaymentProvider, CheckoutContext, WebhookContext, CheckoutResult, WebhookResult } from "./types";

const RZP_BASE = "https://api.razorpay.com/v1";

export const razorpay: PaymentProvider = {
  name: "razorpay",

  async createCheckout(ctx: CheckoutContext): Promise<CheckoutResult> {
    const keyId = ctx.gateway.apiKey?.trim();
    const keySecret = ctx.gateway.apiSecret?.trim();
    if (!keyId || !keySecret) throw new Error("Razorpay key_id and key_secret required");

    const auth = "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch(`${RZP_BASE}/payment_links`, {
      method: "POST",
      headers: { "Authorization": auth, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Math.round(Number(ctx.payment.amount) * 100),
        currency: ctx.payment.currency,
        accept_partial: false,
        reference_id: ctx.payment.invoiceNumber,
        description: `${ctx.payment.planName} subscription`,
        notify: { sms: false, email: false },
        reminder_enable: false,
        callback_url: ctx.successUrl,
        callback_method: "get",
        notes: { invoice_number: ctx.payment.invoiceNumber },
      }),
    });
    if (!res.ok) throw new Error(`Razorpay payment_link failed: ${res.status} ${await res.text()}`);
    const data = await res.json() as { short_url?: string };
    if (!data.short_url) throw new Error("Razorpay did not return short_url");
    return { redirectUrl: data.short_url };
  },

  async verifyWebhook(ctx: WebhookContext): Promise<WebhookResult> {
    const secret = ctx.gateway.webhookSecret?.trim();
    if (!secret) throw new Error("Razorpay webhook secret not configured");
    const sig = ctx.headers["x-razorpay-signature"] as string | undefined;
    if (!sig) throw new Error("Missing x-razorpay-signature");

    const expected = crypto.createHmac("sha256", secret).update(ctx.rawBody).digest("hex");
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
      throw new Error("Razorpay signature verification failed");
    }

    const evt = ctx.body as { event?: string; payload?: any };
    const payload = evt.payload ?? {};
    const link = payload.payment_link?.entity ?? {};
    const payment = payload.payment?.entity ?? {};
    const invoiceNumber = (link.reference_id ?? link.notes?.invoice_number ?? payment.notes?.invoice_number) as string | undefined;
    if (!invoiceNumber) return { invoiceNumber: "", status: "ignored" };

    if (evt.event === "payment_link.paid" || evt.event === "payment.captured") {
      return { invoiceNumber, status: "approved", providerRef: String(payment.id ?? link.id ?? "") };
    }
    if (evt.event === "payment_link.cancelled" || evt.event === "payment_link.expired" || evt.event === "payment.failed") {
      return { invoiceNumber, status: "rejected", providerRef: String(payment.id ?? link.id ?? "") };
    }
    return { invoiceNumber, status: "ignored" };
  },
};
