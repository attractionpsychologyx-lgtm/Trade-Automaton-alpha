import { pgTable, text, serial, timestamp, boolean, integer, numeric, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  isBanned: boolean("is_banned").notNull().default(false),
  isSubscribed: boolean("is_subscribed").notNull().default(false),
  subscriptionPlan: text("subscription_plan"),
  subscriptionActivatedAt: timestamp("subscription_activated_at", { withTimezone: true }),
  subscriptionExpiresAt: timestamp("subscription_expires_at", { withTimezone: true }),
  tradingEnabled: boolean("trading_enabled").notNull().default(false),
  selectedAlgorithm: text("selected_algorithm"),
  tradeQuantity: numeric("trade_quantity", { precision: 18, scale: 8 }).notNull().default("1"),
  tradeMultiplier: integer("trade_multiplier").notNull().default(1),
  isEmailVerified: boolean("is_email_verified").notNull().default(false),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpiry: timestamp("email_verification_expiry", { withTimezone: true }),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpiry: timestamp("password_reset_expiry", { withTimezone: true }),
  // Indian state for GST place-of-supply (e.g. "Maharashtra", "Karnataka").
  // Used by the invoice generator to decide CGST+SGST vs IGST.
  userState: text("user_state"),
  // ISO-2 country code (e.g. "IN", "US"). Drives whether GST applies at all
  // — invoices to non-Indian customers are zero-rated (export of services).
  // Defaults to "IN" so existing users keep their current treatment until
  // they update their billing address.
  userCountry: text("user_country").default("IN"),
  // Billing-address fields collected at checkout. Snapshotted onto each
  // payment so historical invoices remain correct even if the user later
  // changes their address.
  billingName: text("billing_name"),
  billingAddress: text("billing_address"),
  billingCity: text("billing_city"),
  billingPostalCode: text("billing_postal_code"),
  // Tracks which expiry warning we last sent ("T-3", "T-1", "T-0", or null).
  // Lets the expiry watchdog avoid spamming the same user every hour.
  lastExpiryNoticeStage: text("last_expiry_notice_stage"),
  lastExpiryNoticeAt: timestamp("last_expiry_notice_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const paymentGatewaysTable = pgTable("payment_gateways", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  displayName: text("display_name").notNull(),
  category: text("category").notNull().default("fiat"),
  enabled: boolean("enabled").notNull().default(false),
  apiKey: text("api_key"),
  apiSecret: text("api_secret"),
  webhookSecret: text("webhook_secret"),
  extraConfig: text("extra_config"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type PaymentGateway = typeof paymentGatewaysTable.$inferSelect;

export const emailSettingsTable = pgTable("email_settings", {
  id: serial("id").primaryKey(),
  host: text("host").notNull().default("smtp.resend.com"),
  port: integer("port").notNull().default(465),
  secure: boolean("secure").notNull().default(true),
  user: text("user").notNull().default("resend"),
  password: text("password"),
  fromEmail: text("from_email").notNull().default("noreply@alpharapid.com"),
  fromName: text("from_name").notNull().default("ALPHARAPID"),
  enabled: boolean("enabled").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type EmailSettings = typeof emailSettingsTable.$inferSelect;

export const paymentsTable = pgTable("payments", {
  id: serial("id").primaryKey(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  planId: integer("plan_id"),
  planName: text("plan_name").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("INR"),
  paymentType: text("payment_type").notNull().default("offline"),
  gateway: text("gateway"),
  status: text("status").notNull().default("pending"),
  transactionId: text("transaction_id"),
  proofNotes: text("proof_notes"),
  adminNote: text("admin_note"),
  subscriptionDays: integer("subscription_days").notNull().default(30),
  couponCode: text("coupon_code"),
  discountAmount: numeric("discount_amount", { precision: 12, scale: 2 }),
  originalAmount: numeric("original_amount", { precision: 12, scale: 2 }),
  meta: jsonb("meta"),
  // Tax breakdown captured at payment-approval time. `taxAmount` is the total
  // tax in INR (or whatever currency); `taxBreakdown` is a JSON snapshot of
  // the rate + components (CGST/SGST or IGST) so the invoice can be
  // re-rendered later without recomputing from current settings.
  taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }),
  taxBreakdown: jsonb("tax_breakdown"),
  // Snapshot of the user's billing details (name, address, country, state)
  // taken at activation time. Frozen with the payment so historical
  // invoices keep showing the bill-to that was used at the time.
  billingSnapshot: jsonb("billing_snapshot"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Payment = typeof paymentsTable.$inferSelect;
export type InsertPayment = typeof paymentsTable.$inferInsert;

// Singleton row holding the business / tax configuration shown on every
// invoice. We always read row id=1; the admin business-settings UI
// upserts into that row.
export const businessSettingsTable = pgTable("business_settings", {
  id: serial("id").primaryKey(),
  businessName: text("business_name").notNull().default("ALPHARAPID"),
  businessAddress: text("business_address"),
  businessEmail: text("business_email"),
  businessPhone: text("business_phone"),
  gstin: text("gstin"),
  panNumber: text("pan_number"),
  hsnCode: text("hsn_code").default("997331"),
  placeOfSupply: text("place_of_supply"),
  gstEnabled: boolean("gst_enabled").notNull().default(false),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).notNull().default("18"),
  pricesIncludeTax: boolean("prices_include_tax").notNull().default(true),
  invoicePrefix: text("invoice_prefix").notNull().default("INV"),
  invoiceFooter: text("invoice_footer"),
  logoUrl: text("logo_url"),
  faviconUrl: text("favicon_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
export type BusinessSettings = typeof businessSettingsTable.$inferSelect;

export const couponsTable = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  description: text("description"),
  discountType: text("discount_type").notNull().default("percent"),
  discountValue: numeric("discount_value", { precision: 12, scale: 2 }).notNull(),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  perUserLimit: integer("per_user_limit").notNull().default(1),
  minAmount: numeric("min_amount", { precision: 12, scale: 2 }),
  applicablePlanIds: jsonb("applicable_plan_ids"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Coupon = typeof couponsTable.$inferSelect;
export type InsertCoupon = typeof couponsTable.$inferInsert;

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
