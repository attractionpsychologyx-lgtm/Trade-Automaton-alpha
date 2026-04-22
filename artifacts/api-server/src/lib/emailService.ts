import nodemailer from "nodemailer";
import { logger } from "./logger";
import { db, emailSettingsTable, businessSettingsTable } from "@workspace/db";

const APP_URL = (process.env.PUBLIC_URL?.replace(/\/$/, ""))
  || (process.env.PUBLIC_BASE_URL?.replace(/\/$/, ""))
  || (process.env.NODE_ENV === "production"
    ? ""
    : `http://localhost:${process.env.PORT ?? 3000}`);

export type EmailResult = { sent: boolean; configError?: boolean; message?: string };

// Cache SMTP settings for 60s to avoid DB hit on every email
let cachedSettings: { data: typeof emailSettingsTable.$inferSelect | null; at: number } | null = null;
let cachedBusiness: { data: typeof businessSettingsTable.$inferSelect | null; at: number } | null = null;

async function getSmtpSettings() {
  const now = Date.now();
  if (cachedSettings && now - cachedSettings.at < 60_000) return cachedSettings.data;
  const [row] = await db.select().from(emailSettingsTable).limit(1);
  cachedSettings = { data: row ?? null, at: now };
  return cachedSettings.data;
}

export async function getBusinessSettings() {
  const now = Date.now();
  if (cachedBusiness && now - cachedBusiness.at < 60_000) return cachedBusiness.data;
  const [row] = await db.select().from(businessSettingsTable).limit(1);
  cachedBusiness = { data: row ?? null, at: now };
  return cachedBusiness.data;
}

export function invalidateEmailSettingsCache() {
  cachedSettings = null;
}

export function invalidateBusinessSettingsCache() {
  cachedBusiness = null;
}

async function createTransporter() {
  const settings = await getSmtpSettings();
  if (!settings || !settings.enabled || !settings.password) return null;
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.user, pass: settings.password },
  });
}

async function getFromAddress() {
  const settings = await getSmtpSettings();
  if (settings?.fromName && settings?.fromEmail) {
    return `"${settings.fromName}" <${settings.fromEmail}>`;
  }
  return '"ALPHARAPID" <noreply@alpharapid.com>';
}

function classifyError(err: unknown): EmailResult {
  if (err && typeof err === "object") {
    const e = err as { code?: string; responseCode?: number; message?: string };
    if (e.code === "ECONNREFUSED" || e.code === "ENOTFOUND") {
      return { sent: false, configError: true, message: `Cannot connect to SMTP server. Check host/port settings.` };
    }
    if (e.responseCode === 535 || e.responseCode === 530) {
      return { sent: false, configError: true, message: "SMTP authentication failed. Check username/password." };
    }
  }
  return { sent: false, message: "Email delivery failed. Please try again." };
}

const BASE_HTML = (body: string) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111;border:1px solid #222;border-radius:12px;overflow:hidden;">
        <tr>
          <td style="background:#0ea5e9;padding:24px 32px;">
            <span style="font-size:18px;font-weight:700;color:#fff;font-family:monospace;letter-spacing:1px;">⚡ ALPHARAPID</span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">${body}</td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

async function safeSend(args: {
  to: string;
  subject: string;
  html: string;
  context?: Record<string, unknown>;
}): Promise<EmailResult> {
  const transporter = await createTransporter();
  if (!transporter) {
    logger.warn({ to: args.to, subject: args.subject, ...args.context }, "SMTP not configured — skipping email");
    return { sent: false, configError: true, message: "Email service not configured" };
  }
  try {
    await transporter.sendMail({
      from: await getFromAddress(),
      to: args.to,
      subject: args.subject,
      html: args.html,
    });
    logger.info({ to: args.to, subject: args.subject }, "Email sent via SMTP");
    return { sent: true };
  } catch (err) {
    logger.error({ err, to: args.to, subject: args.subject }, "Email send failed");
    return classifyError(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Account & auth emails
// ──────────────────────────────────────────────────────────────────────────

export async function sendVerificationEmail(toEmail: string, toName: string, token: string): Promise<EmailResult> {
  const verifyUrl = `${APP_URL}/verify-email?token=${token}`;
  return safeSend({
    to: toEmail,
    subject: "Verify your ALPHARAPID account",
    html: BASE_HTML(`
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Verify your email address</h2>
      <p style="margin:0 0 24px;color:#888;font-size:14px;">Hi ${esc(toName)}, click the button below to verify your email and activate your account.</p>
      <a href="${verifyUrl}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Verify Email Address</a>
      <p style="margin:24px 0 0;color:#555;font-size:12px;">This link expires in 24 hours. If you didn't create an account, ignore this email.</p>
      <hr style="margin:24px 0;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#444;font-size:11px;word-break:break-all;">Or copy: <a href="${verifyUrl}" style="color:#0ea5e9;">${verifyUrl}</a></p>
    `),
  });
}

export async function sendPasswordResetEmail(toEmail: string, toName: string, token: string): Promise<EmailResult> {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`;
  return safeSend({
    to: toEmail,
    subject: "Reset your ALPHARAPID password",
    html: BASE_HTML(`
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Reset your password</h2>
      <p style="margin:0 0 24px;color:#888;font-size:14px;">Hi ${esc(toName)}, click the button below to set a new password. This link expires in 1 hour.</p>
      <a href="${resetUrl}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Reset Password</a>
      <p style="margin:24px 0 0;color:#555;font-size:12px;">If you didn't request this, you can safely ignore this email.</p>
      <hr style="margin:24px 0;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#444;font-size:11px;word-break:break-all;">Or copy: <a href="${resetUrl}" style="color:#0ea5e9;">${resetUrl}</a></p>
    `),
  });
}

export async function sendWelcomeEmail(toEmail: string, toName: string): Promise<EmailResult> {
  return safeSend({
    to: toEmail,
    subject: "Welcome to ALPHARAPID 🚀",
    html: BASE_HTML(`
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Welcome aboard, ${esc(toName)}!</h2>
      <p style="margin:0 0 16px;color:#888;font-size:14px;">Your email is verified and your account is ready. Here's how to get your first automated trade firing in under 10 minutes:</p>
      <ol style="margin:0 0 24px 18px;padding:0;color:#bbb;font-size:14px;line-height:1.7;">
        <li>Pick a subscription plan that fits your trade size.</li>
        <li>Connect your Delta or Binance USD-M API key from <strong>API Keys</strong>.</li>
        <li>Subscribe to a strategy and flip <strong>Enable Trading</strong> ON.</li>
      </ol>
      <a href="${APP_URL}/dashboard" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Open Dashboard</a>
      <hr style="margin:28px 0 16px;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#555;font-size:11px;line-height:1.6;">Need help? Reply to this email or message us on WhatsApp from any page on the site.</p>
    `),
  });
}

export async function sendPasswordChangedEmail(toEmail: string, toName: string): Promise<EmailResult> {
  return safeSend({
    to: toEmail,
    subject: "Your ALPHARAPID password was changed",
    html: BASE_HTML(`
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Password changed</h2>
      <p style="margin:0 0 16px;color:#888;font-size:14px;">Hi ${esc(toName)}, your account password was just updated.</p>
      <p style="margin:0 0 16px;color:#bbb;font-size:14px;">If this wasn't you, reset your password right now and contact support.</p>
      <a href="${APP_URL}/forgot-password" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">This wasn't me — Reset Password</a>
      <hr style="margin:28px 0 16px;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#555;font-size:11px;">Time: ${new Date().toUTCString()}</p>
    `),
  });
}

export async function sendApiKeyAddedEmail(
  toEmail: string,
  toName: string,
  exchange: string,
  maskedKey: string,
): Promise<EmailResult> {
  return safeSend({
    to: toEmail,
    subject: `New ${exchange} API key connected to your account`,
    html: BASE_HTML(`
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">API key connected</h2>
      <p style="margin:0 0 16px;color:#888;font-size:14px;">Hi ${esc(toName)}, a new exchange API key was just added to your ALPHARAPID account.</p>
      <div style="background:#0a0a0a;border:1px solid #222;border-radius:8px;padding:14px 18px;margin:0 0 20px;font-family:monospace;font-size:13px;color:#fff;">
        ${exchange} · ${maskedKey}
      </div>
      <p style="margin:0 0 16px;color:#bbb;font-size:14px;">If you didn't do this, remove the key immediately and change your password.</p>
      <a href="${APP_URL}/api-keys" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Manage API Keys</a>
    `),
  });
}

// ──────────────────────────────────────────────────────────────────────────
// Subscription lifecycle emails
// ──────────────────────────────────────────────────────────────────────────

function fmtDateShort(d: Date): string {
  return d.toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

export async function sendSubscriptionExpiringEmail(
  toEmail: string,
  toName: string,
  expiresAt: Date,
  stage: "T-3" | "T-1" | "T-0",
): Promise<EmailResult> {
  const label = stage === "T-3" ? "3 days" : stage === "T-1" ? "1 day" : "today";
  const urgency = stage === "T-0" ? "expiring today" : `expiring in ${label}`;
  const color = stage === "T-0" ? "#dc2626" : stage === "T-1" ? "#f59e0b" : "#0ea5e9";

  return safeSend({
    to: toEmail,
    subject: `Your ALPHARAPID subscription is ${urgency}`,
    html: BASE_HTML(`
      <div style="background:${color};color:#fff;padding:8px 14px;border-radius:6px;display:inline-block;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:14px;">Renewal needed</div>
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Your subscription is ${urgency}</h2>
      <p style="margin:0 0 16px;color:#888;font-size:14px;">Hi ${esc(toName)}, your ALPHARAPID subscription expires on <strong style="color:#fff;">${fmtDateShort(expiresAt)}</strong>.</p>
      <p style="margin:0 0 16px;color:#bbb;font-size:14px;">After expiry, automated trades will <strong>stop firing</strong> on your connected accounts. Any open position you hold won't be auto-closed by the bot — please either renew now or manually flatten before expiry.</p>
      <a href="${APP_URL}/subscription" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Renew Subscription</a>
      <hr style="margin:28px 0 16px;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#555;font-size:11px;line-height:1.6;">You'll get one final notification when your subscription expires.</p>
    `),
  });
}

export async function sendSubscriptionExpiredEmail(
  toEmail: string,
  toName: string,
  expiredAt: Date,
): Promise<EmailResult> {
  return safeSend({
    to: toEmail,
    subject: "Your ALPHARAPID subscription has expired",
    html: BASE_HTML(`
      <div style="background:#dc2626;color:#fff;padding:8px 14px;border-radius:6px;display:inline-block;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:14px;">Trades stopped</div>
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Subscription expired</h2>
      <p style="margin:0 0 16px;color:#888;font-size:14px;">Hi ${esc(toName)}, your subscription expired on <strong style="color:#fff;">${fmtDateShort(expiredAt)}</strong>. Automated trading on all your connected exchange accounts has been paused.</p>
      <p style="margin:0 0 16px;color:#bbb;font-size:14px;"><strong style="color:#fff;">Note:</strong> Any open positions you had at expiry are still on the exchange — they were not auto-closed. Either renew below to resume the bot, or manually close them on Delta/Binance.</p>
      <a href="${APP_URL}/subscription" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Renew Subscription</a>
      <hr style="margin:28px 0 16px;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#555;font-size:11px;line-height:1.6;">Your account, API keys, settings and history are preserved. Renewing instantly resumes trading.</p>
    `),
  });
}

// ──────────────────────────────────────────────────────────────────────────
// Tax-aware payment invoice
// ──────────────────────────────────────────────────────────────────────────

export interface TaxBreakdown {
  rate: number;            // e.g. 18
  taxAmount: number;       // total tax in currency
  baseAmount: number;      // pre-tax
  totalAmount: number;     // base + tax (= what user paid)
  components: Array<{ label: string; rate: number; amount: number }>;
  pricesIncludeTax: boolean;
  /** True for sales to customers outside India (zero-rated under GST §16). */
  exportOfServices?: boolean;
}

export interface BillingSnapshot {
  name?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  email?: string | null;
}

export interface InvoiceEmailArgs {
  toEmail: string;
  toName: string;
  invoiceNumber: string;
  planName: string;
  amount: string | number;
  currency: string;
  paymentType: string;
  gateway?: string | null;
  transactionId?: string | null;
  subscriptionDays: number;
  subscriptionExpiresAt: Date;
  couponCode?: string | null;
  discountAmount?: string | number | null;
  originalAmount?: string | number | null;
  paidAt: Date;
  tax?: TaxBreakdown | null;
  billing?: BillingSnapshot | null;
}

/**
 * Escape a string for safe interpolation into HTML email templates. The
 * billing snapshot contains user-supplied PII (name, address, etc.) that
 * gets rendered into outbound invoice emails — without escaping, an
 * attacker could inject phishing markup that downstream mail clients may
 * render. This is a persistent injection sink, so we escape on render.
 */
function esc(value: unknown): string {
  if (value == null) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtMoney(amount: string | number, currency: string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(n)) return `${amount} ${currency}`;
  const sym = currency === "INR" ? "₹" : currency === "USD" ? "$" : "";
  return `${sym}${n.toFixed(2)} ${sym ? "" : currency}`.trim();
}

function fmtDate(d: Date): string {
  return d.toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

/**
 * Compute the GST breakdown for a paid amount given the configured rate
 * and whether the displayed price is inclusive or exclusive of tax.
 *
 *   pricesIncludeTax=true  →  paidAmount already contains the tax;
 *                              base = paid / (1 + rate/100); tax = paid - base.
 *   pricesIncludeTax=false →  paidAmount is the base; tax is added on top
 *                              and the user actually paid base + tax.
 *
 * Splits the tax into CGST + SGST (intra-state) when business state ==
 * user state, otherwise into a single IGST line. Falls back to IGST when
 * either state is missing.
 */
export function computeTaxBreakdown(args: {
  paidAmount: number;
  gstRate: number;
  pricesIncludeTax: boolean;
  businessState?: string | null;
  userState?: string | null;
  /**
   * ISO country code of the customer. Indian GST only applies to customers
   * inside India — sales to other countries are an export of services and
   * are zero-rated under IGST §16. Returning a "no tax" breakdown means the
   * full paid amount is treated as the base, no tax components are shown,
   * and the invoice will render as a non-taxable receipt.
   */
  userCountry?: string | null;
}): TaxBreakdown {
  const rate = args.gstRate;
  // Export of services (customer outside India) → zero-rated. We still
  // return a TaxBreakdown for the email template to render so the invoice
  // can show "GST: Not applicable (export of services)" cleanly.
  const isExport = !!args.userCountry && args.userCountry.trim().toUpperCase() !== "IN";
  if (isExport) {
    return {
      rate: 0,
      taxAmount: 0,
      baseAmount: Number(args.paidAmount.toFixed(2)),
      totalAmount: Number(args.paidAmount.toFixed(2)),
      components: [],
      pricesIncludeTax: args.pricesIncludeTax,
      exportOfServices: true,
    };
  }
  const intraState =
    !!args.businessState && !!args.userState &&
    args.businessState.trim().toLowerCase() === args.userState.trim().toLowerCase();

  let base: number;
  let tax: number;
  let total: number;
  if (args.pricesIncludeTax) {
    base = args.paidAmount / (1 + rate / 100);
    tax = args.paidAmount - base;
    total = args.paidAmount;
  } else {
    base = args.paidAmount;
    tax = base * (rate / 100);
    total = base + tax;
  }

  const components = intraState
    ? [
        { label: `CGST @ ${(rate / 2).toFixed(2)}%`, rate: rate / 2, amount: tax / 2 },
        { label: `SGST @ ${(rate / 2).toFixed(2)}%`, rate: rate / 2, amount: tax / 2 },
      ]
    : [{ label: `IGST @ ${rate.toFixed(2)}%`, rate, amount: tax }];

  return {
    rate,
    taxAmount: Number(tax.toFixed(2)),
    baseAmount: Number(base.toFixed(2)),
    totalAmount: Number(total.toFixed(2)),
    components: components.map(c => ({ ...c, amount: Number(c.amount.toFixed(2)) })),
    pricesIncludeTax: args.pricesIncludeTax,
  };
}

export async function sendPaymentInvoiceEmail(args: InvoiceEmailArgs): Promise<EmailResult> {
  const business = await getBusinessSettings();

  // All values flowing through `row` originate from user/admin input or
  // payment-gateway responses — escape on render to keep email HTML safe.
  const row = (label: string, value: string) => `
    <tr>
      <td style="padding:8px 0;color:#888;font-size:13px;">${esc(label)}</td>
      <td style="padding:8px 0;color:#fff;font-size:13px;text-align:right;font-weight:600;">${esc(value)}</td>
    </tr>`;

  const discountRows = args.discountAmount && args.originalAmount
    ? row("Original Amount", fmtMoney(args.originalAmount, args.currency)) +
      row(`Coupon (${args.couponCode ?? ""})`, `− ${fmtMoney(args.discountAmount, args.currency)}`)
    : "";

  const txRow = args.transactionId ? row("Transaction ID", args.transactionId) : "";
  const gatewayRow = args.gateway
    ? row("Payment Method", `${args.gateway.toUpperCase()} (${args.paymentType})`)
    : row("Payment Method", args.paymentType);

  // Tax rows: skip entirely for export-of-services (we render an explanatory
  // note instead so the customer understands why no GST is charged).
  const isExport = args.tax?.exportOfServices === true;
  const taxRows = args.tax && !isExport && args.tax.components.length > 0
    ? row("Subtotal (excl. tax)", fmtMoney(args.tax.baseAmount, args.currency)) +
      args.tax.components.map(c => row(c.label, fmtMoney(c.amount, args.currency))).join("")
    : "";
  const exportNoteRow = isExport
    ? row("GST", "Not applicable (export of services)")
    : "";

  const gstinRow = business?.gstin && !isExport ? row("Our GSTIN", business.gstin) : "";
  const hsnRow = business?.hsnCode ? row("HSN/SAC", business.hsnCode) : "";

  const fromBlock = business
    ? `
      <div style="background:#0a0a0a;border:1px solid #222;border-radius:8px;padding:12px 16px;margin-bottom:12px;">
        <p style="margin:0 0 4px;color:#0ea5e9;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">From</p>
        <p style="margin:0;color:#fff;font-size:13px;font-weight:600;">${esc(business.businessName)}</p>
        ${business.businessAddress ? `<p style="margin:4px 0 0;color:#888;font-size:12px;line-height:1.5;white-space:pre-line;">${esc(business.businessAddress)}</p>` : ""}
        ${business.gstin ? `<p style="margin:4px 0 0;color:#888;font-size:12px;">GSTIN: <span style="color:#fff;font-family:monospace;">${esc(business.gstin)}</span></p>` : ""}
        ${business.businessEmail ? `<p style="margin:4px 0 0;color:#888;font-size:12px;">${esc(business.businessEmail)}</p>` : ""}
      </div>`
    : "";

  // Bill To block — rendered when we have any billing-snapshot details.
  // Always falls back to the user's name + email so the invoice is never
  // missing a Bill To.
  const b = args.billing ?? {};
  const billLines = [
    b.name || args.toName,
    b.address,
    [b.city, b.state, b.postalCode].filter(Boolean).join(", "),
    b.country,
    b.email || args.toEmail,
  ].filter(Boolean) as string[];
  // Every value here is user-controlled PII. We HTML-escape on render to
  // prevent stored XSS / phishing-markup injection in the outbound email.
  const billToBlock = `
      <div style="background:#0a0a0a;border:1px solid #222;border-radius:8px;padding:12px 16px;margin-bottom:16px;">
        <p style="margin:0 0 4px;color:#0ea5e9;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Bill To</p>
        ${billLines.map((l, i) => `<p style="margin:${i === 0 ? "0" : "2px 0 0"};color:${i === 0 ? "#fff" : "#888"};font-size:${i === 0 ? "13" : "12"}px;font-weight:${i === 0 ? "600" : "400"};line-height:1.5;">${esc(l)}</p>`).join("")}
      </div>`;

  const footerLine = business?.invoiceFooter
    ? `<p style="margin:12px 0 0;color:#666;font-size:11px;line-height:1.6;">${esc(business.invoiceFooter)}</p>`
    : "";

  return safeSend({
    to: args.toEmail,
    subject: `Tax Invoice ${args.invoiceNumber} — ALPHARAPID`,
    context: { invoice: args.invoiceNumber },
    html: BASE_HTML(`
      <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Payment received</h2>
      <p style="margin:0 0 24px;color:#888;font-size:14px;">
        Hi ${esc(args.toName)}, thank you for subscribing to <strong style="color:#fff;">${esc(args.planName)}</strong>.
        Your subscription is now active. ${args.tax && !isExport ? "This is your tax invoice." : "This is your receipt."}
      </p>

      ${fromBlock}
      ${billToBlock}

      <div style="background:#0a0a0a;border:1px solid #222;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
        <p style="margin:0 0 12px;color:#0ea5e9;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">${args.tax && !isExport ? "Tax Invoice" : "Invoice"}</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
          ${row("Invoice Number", args.invoiceNumber)}
          ${row("Date", fmtDate(args.paidAt))}
          ${row("Plan", args.planName)}
          ${row("Duration", `${args.subscriptionDays} days`)}
          ${gatewayRow}
          ${txRow}
          ${discountRows}
          ${gstinRow}
          ${hsnRow}
          ${exportNoteRow}
          ${taxRows ? `<tr><td colspan="2" style="border-top:1px solid #222;padding:0;"></td></tr>${taxRows}` : ""}
          <tr><td colspan="2" style="border-top:1px solid #222;padding:0;"></td></tr>
          <tr>
            <td style="padding:12px 0 0;color:#fff;font-size:15px;font-weight:700;">Total Paid</td>
            <td style="padding:12px 0 0;color:#22d3ee;font-size:16px;text-align:right;font-weight:700;">${fmtMoney(args.amount, args.currency)}</td>
          </tr>
        </table>
        ${footerLine}
      </div>

      <div style="background:#0a0a0a;border:1px solid #222;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
        <p style="margin:0 0 6px;color:#0ea5e9;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Subscription</p>
        <p style="margin:0;color:#fff;font-size:14px;">Active until <strong>${fmtDate(args.subscriptionExpiresAt)}</strong></p>
      </div>

      <p style="margin:0 0 8px;color:#888;font-size:13px;">You can now connect your Delta/Binance API keys and subscribe to strategies from your dashboard.</p>
      <a href="${APP_URL}/dashboard" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;margin-top:8px;">Open Dashboard</a>

      <hr style="margin:28px 0 16px;border:none;border-top:1px solid #222;">
      <p style="margin:0;color:#555;font-size:11px;line-height:1.6;">
        Keep this email as your tax-compliant receipt. For billing or support, reply to this email or contact us through the dashboard.
      </p>
    `),
  });
}

export async function testSmtpConnection(to: string): Promise<EmailResult> {
  const transporter = await createTransporter();
  if (!transporter) {
    return { sent: false, configError: true, message: "SMTP is disabled or password not set." };
  }
  try {
    await transporter.verify();
    await transporter.sendMail({
      from: await getFromAddress(),
      to,
      subject: "ALPHARAPID SMTP Test",
      html: BASE_HTML(`
        <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">SMTP test successful!</h2>
        <p style="margin:0;color:#888;font-size:14px;">Your ALPHARAPID email settings are working correctly. This is a test email.</p>
      `),
    });
    return { sent: true, message: "Test email sent successfully!" };
  } catch (err) {
    logger.error({ err, to }, "SMTP test failed");
    return classifyError(err);
  }
}
