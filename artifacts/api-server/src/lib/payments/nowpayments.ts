import crypto from "crypto";
import type { PaymentProvider, CheckoutContext, WebhookContext, CheckoutResult, WebhookResult } from "./types";

const NP_BASE = "https://api.nowpayments.io/v1";

export const nowpayments: PaymentProvider = {
  name: "nowpayments",

  async createCheckout(ctx: CheckoutContext): Promise<CheckoutResult> {
    const apiKey = ctx.gateway.apiKey?.trim();
    if (!apiKey) throw new Error("NOWPayments API key not configured");

    const res = await fetch(`${NP_BASE}/invoice`, {
      method: "POST",
      headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        price_amount: Number(ctx.payment.amount),
        price_currency: ctx.payment.currency.toLowerCase(),
        order_id: ctx.payment.invoiceNumber,
        order_description: `${ctx.payment.planName} subscription`,
        ipn_callback_url: ctx.webhookUrl,
        success_url: ctx.successUrl,
        cancel_url: ctx.cancelUrl,
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`NOWPayments invoice creation failed: ${res.status} ${txt}`);
    }
    const data = await res.json() as { invoice_url?: string; id?: string };
    if (!data.invoice_url) throw new Error("NOWPayments did not return invoice_url");
    return { redirectUrl: data.invoice_url };
  },

  async verifyWebhook(ctx: WebhookContext): Promise<WebhookResult> {
    const ipnSecret = ctx.gateway.webhookSecret?.trim();
    const sig = ctx.headers["x-nowpayments-sig"] as string | undefined;

    if (!ipnSecret) throw new Error("NOWPayments IPN secret not configured — cannot accept webhook");
    if (!sig) throw new Error("Missing x-nowpayments-sig header");

    const sortedBody = JSON.stringify(sortObjectKeys(ctx.body));
    const expected = crypto.createHmac("sha512", ipnSecret).update(sortedBody).digest("hex");
    if (expected !== sig) throw new Error("NOWPayments signature mismatch");

    const orderId = ctx.body.order_id as string | undefined;
    const status = (ctx.body.payment_status as string | undefined) ?? "";
    if (!orderId) throw new Error("NOWPayments webhook missing order_id");

    const successStatuses = new Set(["finished", "confirmed", "sending"]);
    const failStatuses = new Set(["failed", "expired", "refunded"]);

    if (successStatuses.has(status)) {
      return { invoiceNumber: orderId, status: "approved", providerRef: String(ctx.body.payment_id ?? "") };
    }
    if (failStatuses.has(status)) {
      return { invoiceNumber: orderId, status: "rejected", providerRef: String(ctx.body.payment_id ?? "") };
    }
    return { invoiceNumber: orderId, status: "ignored" };
  },
};

function sortObjectKeys(obj: any): any {
  if (Array.isArray(obj)) return obj.map(sortObjectKeys);
  if (obj && typeof obj === "object") {
    return Object.keys(obj).sort().reduce((acc: any, k) => { acc[k] = sortObjectKeys(obj[k]); return acc; }, {});
  }
  return obj;
}
