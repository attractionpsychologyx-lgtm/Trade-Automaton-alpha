import nodemailer from "nodemailer";
import { logger } from "./logger";
import { db, emailSettingsTable } from "@workspace/db";

const APP_URL = process.env.NODE_ENV === "production"
  ? "https://alpharapid.com"
  : `http://localhost:${process.env.PORT ?? 3000}`;

export type EmailResult = { sent: boolean; configError?: boolean; message?: string };

// Cache SMTP settings for 60s to avoid DB hit on every email
let cachedSettings: { data: typeof emailSettingsTable.$inferSelect | null; at: number } | null = null;

async function getSmtpSettings() {
  const now = Date.now();
  if (cachedSettings && now - cachedSettings.at < 60_000) return cachedSettings.data;
  const [row] = await db.select().from(emailSettingsTable).limit(1);
  cachedSettings = { data: row ?? null, at: now };
  return cachedSettings.data;
}

export function invalidateEmailSettingsCache() {
  cachedSettings = null;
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
      <table width="480" cellpadding="0" cellspacing="0" style="background:#111;border:1px solid #222;border-radius:12px;overflow:hidden;">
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

export async function sendVerificationEmail(
  toEmail: string,
  toName: string,
  token: string
): Promise<EmailResult> {
  const verifyUrl = `${APP_URL}/verify-email?token=${token}`;
  const transporter = await createTransporter();

  if (!transporter) {
    logger.warn({ toEmail, verifyUrl }, "SMTP not configured — skipping verification email");
    return { sent: false, configError: true, message: "Email service is not configured yet. Ask the admin to set up SMTP in the admin panel." };
  }

  try {
    await transporter.sendMail({
      from: await getFromAddress(),
      to: toEmail,
      subject: "Verify your ALPHARAPID account",
      html: BASE_HTML(`
        <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Verify your email address</h2>
        <p style="margin:0 0 24px;color:#888;font-size:14px;">Hi ${toName}, click the button below to verify your email and activate your account.</p>
        <a href="${verifyUrl}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Verify Email Address</a>
        <p style="margin:24px 0 0;color:#555;font-size:12px;">This link expires in 24 hours. If you didn't create an account, ignore this email.</p>
        <hr style="margin:24px 0;border:none;border-top:1px solid #222;">
        <p style="margin:0;color:#444;font-size:11px;word-break:break-all;">Or copy: <a href="${verifyUrl}" style="color:#0ea5e9;">${verifyUrl}</a></p>
      `),
    });
    logger.info({ toEmail }, "Verification email sent via SMTP");
    return { sent: true };
  } catch (err) {
    logger.error({ err, toEmail }, "Verification email SMTP error");
    return classifyError(err);
  }
}

export async function sendPasswordResetEmail(
  toEmail: string,
  toName: string,
  token: string
): Promise<EmailResult> {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`;
  const transporter = await createTransporter();

  if (!transporter) {
    logger.warn({ toEmail, resetUrl }, "SMTP not configured — skipping password reset email");
    return { sent: false, configError: true, message: "Email service is not configured. Contact admin." };
  }

  try {
    await transporter.sendMail({
      from: await getFromAddress(),
      to: toEmail,
      subject: "Reset your ALPHARAPID password",
      html: BASE_HTML(`
        <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Reset your password</h2>
        <p style="margin:0 0 24px;color:#888;font-size:14px;">Hi ${toName}, click the button below to set a new password. This link expires in 1 hour.</p>
        <a href="${resetUrl}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Reset Password</a>
        <p style="margin:24px 0 0;color:#555;font-size:12px;">If you didn't request this, you can safely ignore this email.</p>
        <hr style="margin:24px 0;border:none;border-top:1px solid #222;">
        <p style="margin:0;color:#444;font-size:11px;word-break:break-all;">Or copy: <a href="${resetUrl}" style="color:#0ea5e9;">${resetUrl}</a></p>
      `),
    });
    logger.info({ toEmail }, "Password reset email sent via SMTP");
    return { sent: true };
  } catch (err) {
    logger.error({ err, toEmail }, "Password reset email SMTP error");
    return classifyError(err);
  }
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
