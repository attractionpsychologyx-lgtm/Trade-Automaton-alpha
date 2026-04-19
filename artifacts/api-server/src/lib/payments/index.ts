import type { PaymentProvider } from "./types";
import { nowpayments } from "./nowpayments";
import { paypal } from "./paypal";
import { stripe } from "./stripe";
import { razorpay } from "./razorpay";

const PROVIDERS: Record<string, PaymentProvider> = {
  nowpayments,
  paypal,
  stripe,
  razorpay,
};

export const SUPPORTED_GATEWAYS = Object.keys(PROVIDERS);

export function getProvider(name: string): PaymentProvider | null {
  return PROVIDERS[name] ?? null;
}

export { activatePayment, rejectPayment } from "./activate";
export { capturePayPalOrder } from "./paypal";
export type { CheckoutContext, WebhookContext, CheckoutResult, WebhookResult, PaymentProvider } from "./types";
