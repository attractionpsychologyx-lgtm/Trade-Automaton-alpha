import type { PaymentProvider, CheckoutContext, WebhookContext, CheckoutResult, WebhookResult } from "./types";

function getPayPalBase(gw: { extraConfig?: string | null }): string {
  try {
    const cfg = gw.extraConfig ? JSON.parse(gw.extraConfig) : {};
    return cfg.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  } catch {
    return "https://api-m.sandbox.paypal.com";
  }
}

async function getAccessToken(base: string, clientId: string, clientSecret: string): Promise<string> {
  const res = await fetch(`${base}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      "Authorization": "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`PayPal auth failed: ${res.status} ${await res.text()}`);
  const data = await res.json() as { access_token?: string };
  if (!data.access_token) throw new Error("PayPal did not return access_token");
  return data.access_token;
}

export const paypal: PaymentProvider = {
  name: "paypal",

  async createCheckout(ctx: CheckoutContext): Promise<CheckoutResult> {
    const clientId = ctx.gateway.apiKey?.trim();
    const clientSecret = ctx.gateway.apiSecret?.trim();
    if (!clientId || !clientSecret) throw new Error("PayPal client_id and client_secret required");

    const base = getPayPalBase(ctx.gateway);
    const token = await getAccessToken(base, clientId, clientSecret);

    const currency = ctx.payment.currency === "INR" ? "USD" : ctx.payment.currency;
    if (currency !== ctx.payment.currency) {
      throw new Error("PayPal does not support INR for this account — please pay in USD");
    }

    const res = await fetch(`${base}/v2/checkout/orders`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: ctx.payment.invoiceNumber,
          custom_id: ctx.payment.invoiceNumber,
          description: `${ctx.payment.planName} subscription`,
          amount: { currency_code: currency, value: Number(ctx.payment.amount).toFixed(2) },
        }],
        application_context: {
          brand_name: "ALPHARAPID",
          user_action: "PAY_NOW",
          return_url: ctx.successUrl,
          cancel_url: ctx.cancelUrl,
        },
      }),
    });
    if (!res.ok) throw new Error(`PayPal order creation failed: ${res.status} ${await res.text()}`);
    const data = await res.json() as { id?: string; links?: { rel: string; href: string }[] };
    const approve = data.links?.find(l => l.rel === "approve");
    if (!approve) throw new Error("PayPal did not return approve link");
    return { redirectUrl: approve.href };
  },

  async verifyWebhook(ctx: WebhookContext): Promise<WebhookResult> {
    const clientId = ctx.gateway.apiKey?.trim();
    const clientSecret = ctx.gateway.apiSecret?.trim();
    const webhookId = ctx.gateway.webhookSecret?.trim();
    if (!clientId || !clientSecret || !webhookId) throw new Error("PayPal credentials/webhook_id missing");

    const base = getPayPalBase(ctx.gateway);
    const token = await getAccessToken(base, clientId, clientSecret);

    const verifyRes = await fetch(`${base}/v1/notifications/verify-webhook-signature`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        auth_algo: ctx.headers["paypal-auth-algo"],
        cert_url: ctx.headers["paypal-cert-url"],
        transmission_id: ctx.headers["paypal-transmission-id"],
        transmission_sig: ctx.headers["paypal-transmission-sig"],
        transmission_time: ctx.headers["paypal-transmission-time"],
        webhook_id: webhookId,
        webhook_event: ctx.body,
      }),
    });
    const verifyData = await verifyRes.json() as { verification_status?: string };
    if (verifyData.verification_status !== "SUCCESS") throw new Error("PayPal webhook signature verification failed");

    const event = ctx.body as { event_type?: string; resource?: any };
    const evt = event.event_type ?? "";
    const resource = event.resource ?? {};
    const customId: string | undefined = resource.custom_id ?? resource.purchase_units?.[0]?.custom_id ?? resource.purchase_units?.[0]?.reference_id;
    const providerRef: string = String(resource.id ?? "");
    if (!customId) return { invoiceNumber: "", status: "ignored" };

    if (evt === "PAYMENT.CAPTURE.COMPLETED" || evt === "CHECKOUT.ORDER.APPROVED") {
      return { invoiceNumber: customId, status: "approved", providerRef };
    }
    if (evt === "PAYMENT.CAPTURE.DENIED" || evt === "CHECKOUT.ORDER.VOIDED" || evt === "PAYMENT.CAPTURE.REFUNDED") {
      return { invoiceNumber: customId, status: "rejected", providerRef };
    }
    return { invoiceNumber: customId, status: "ignored" };
  },
};

// Capture a PayPal order on return URL (called from server when user comes back)
export async function capturePayPalOrder(gateway: { apiKey?: string | null; apiSecret?: string | null; extraConfig?: string | null }, orderId: string): Promise<{ status: string; invoiceNumber?: string }> {
  const clientId = gateway.apiKey?.trim();
  const clientSecret = gateway.apiSecret?.trim();
  if (!clientId || !clientSecret) throw new Error("PayPal credentials missing");
  const base = getPayPalBase(gateway);
  const token = await getAccessToken(base, clientId, clientSecret);
  const res = await fetch(`${base}/v2/checkout/orders/${orderId}/capture`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const data = await res.json() as any;
  const invoiceNumber = data?.purchase_units?.[0]?.reference_id ?? data?.purchase_units?.[0]?.payments?.captures?.[0]?.custom_id;
  return { status: data?.status ?? "UNKNOWN", invoiceNumber };
}
