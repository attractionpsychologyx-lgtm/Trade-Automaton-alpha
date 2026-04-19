import { type Payment, type PaymentGateway } from "@workspace/db";

export type CheckoutContext = {
  payment: Payment;
  gateway: PaymentGateway;
  baseUrl: string;
  successUrl: string;
  cancelUrl: string;
  webhookUrl: string;
};

export type CheckoutResult = { redirectUrl: string };

export type WebhookContext = {
  gateway: PaymentGateway;
  headers: Record<string, string | string[] | undefined>;
  rawBody: Buffer;
  body: any;
};

export type WebhookResult = {
  invoiceNumber: string;
  status: "approved" | "rejected" | "ignored";
  providerRef?: string;
};

export interface PaymentProvider {
  name: string;
  createCheckout(ctx: CheckoutContext): Promise<CheckoutResult>;
  verifyWebhook(ctx: WebhookContext): Promise<WebhookResult>;
}
