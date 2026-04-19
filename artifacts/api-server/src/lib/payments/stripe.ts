import crypto from "crypto";
import type { PaymentProvider, CheckoutContext, WebhookContext, CheckoutResult, WebhookResult } from "./types";

const STRIPE_BASE = "https://api.stripe.com/v1";

export const stripe: PaymentProvider = {
  name: "stripe",

  async createCheckout(ctx: CheckoutContext): Promise<CheckoutResult> {
    const apiKey = ctx.gateway.apiKey?.trim();
    if (!apiKey) throw new Error("Stripe secret key not configured");

    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", ctx.successUrl);
    params.set("cancel_url", ctx.cancelUrl);
    params.set("client_reference_id", ctx.payment.invoiceNumber);
    params.set("metadata[invoice_number]", ctx.payment.invoiceNumber);
    params.set("payment_intent_data[metadata][invoice_number]", ctx.payment.invoiceNumber);
    params.set("line_items[0][price_data][currency]", ctx.payment.currency.toLowerCase());
    params.set("line_items[0][price_data][product_data][name]", `${ctx.payment.planName} subscription`);
    params.set("line_items[0][price_data][unit_amount]", String(Math.round(Number(ctx.payment.amount) * 100)));
    params.set("line_items[0][quantity]", "1");

    const res = await fetch(`${STRIPE_BASE}/checkout/sessions`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    if (!res.ok) throw new Error(`Stripe checkout session failed: ${res.status} ${await res.text()}`);
    const data = await res.json() as { url?: string };
    if (!data.url) throw new Error("Stripe did not return a checkout URL");
    return { redirectUrl: data.url };
  },

  async verifyWebhook(ctx: WebhookContext): Promise<WebhookResult> {
    const secret = ctx.gateway.webhookSecret?.trim();
    if (!secret) throw new Error("Stripe webhook signing secret not configured");
    const sigHeader = ctx.headers["stripe-signature"] as string | undefined;
    if (!sigHeader) throw new Error("Missing stripe-signature header");

    const parts = Object.fromEntries(sigHeader.split(",").map(p => p.split("=")));
    const timestamp = parts["t"];
    const v1 = parts["v1"];
    if (!timestamp || !v1) throw new Error("Invalid stripe-signature");

    const signedPayload = `${timestamp}.${ctx.rawBody.toString("utf8")}`;
    const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1))) {
      throw new Error("Stripe signature verification failed");
    }

    const evt = ctx.body as { type?: string; data?: { object?: any } };
    const obj = evt.data?.object ?? {};
    const invoiceNumber = (obj.metadata?.invoice_number ?? obj.client_reference_id) as string | undefined;
    if (!invoiceNumber) return { invoiceNumber: "", status: "ignored" };

    if (evt.type === "checkout.session.completed" || evt.type === "payment_intent.succeeded") {
      return { invoiceNumber, status: "approved", providerRef: String(obj.id ?? "") };
    }
    if (evt.type === "checkout.session.expired" || evt.type === "payment_intent.payment_failed") {
      return { invoiceNumber, status: "rejected", providerRef: String(obj.id ?? "") };
    }
    return { invoiceNumber, status: "ignored" };
  },
};
