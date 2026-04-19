import { Resend } from "resend";
import { logger } from "./logger";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "ALPHARAPID <onboarding@resend.dev>";
const APP_URL = process.env.NODE_ENV === "production"
  ? "https://alpharapid.com"
  : `http://localhost:${process.env.PORT ?? 3000}`;

export type EmailResult = { sent: boolean; configError?: boolean; message?: string };

function classifyResendError(error: unknown): EmailResult {
  if (error && typeof error === "object" && "statusCode" in error) {
    const e = error as { statusCode: number; message?: string };
    if (e.statusCode === 403) {
      return { sent: false, configError: true, message: "Resend domain not verified. Visit resend.com/domains to verify alpharapid.com." };
    }
  }
  return { sent: false, message: "Email delivery failed" };
}

export async function sendPasswordResetEmail(
  toEmail: string,
  toName: string,
  token: string
): Promise<EmailResult> {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`;

  if (!resend) {
    logger.warn({ toEmail, resetUrl }, "RESEND_API_KEY not set — skipping reset email (dev mode)");
    return { sent: true };
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: toEmail,
      subject: "Reset your ALPHARAPID password",
      html: `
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
          <td style="padding:32px;">
            <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Reset your password</h2>
            <p style="margin:0 0 24px;color:#888;font-size:14px;">Hi ${toName}, click the button below to set a new password. This link expires in 1 hour.</p>
            <a href="${resetUrl}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Reset Password</a>
            <p style="margin:24px 0 0;color:#555;font-size:12px;">If you didn't request this, you can safely ignore this email. Your password won't change.</p>
            <hr style="margin:24px 0;border:none;border-top:1px solid #222;">
            <p style="margin:0;color:#444;font-size:11px;word-break:break-all;">Or copy this link: <a href="${resetUrl}" style="color:#0ea5e9;">${resetUrl}</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });

    if (error) {
      logger.error({ error, toEmail }, "Resend password reset email failed");
      return classifyResendError(error);
    }

    logger.info({ toEmail }, "Password reset email sent");
    return { sent: true };
  } catch (err) {
    logger.error({ err, toEmail }, "Password reset email send error");
    return classifyResendError(err);
  }
}

export async function sendVerificationEmail(
  toEmail: string,
  toName: string,
  token: string
): Promise<EmailResult> {
  const verifyUrl = `${APP_URL}/verify-email?token=${token}`;

  if (!resend) {
    logger.warn({ toEmail, verifyUrl }, "RESEND_API_KEY not set — skipping email send (dev mode)");
    return { sent: true };
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: toEmail,
      subject: "Verify your ALPHARAPID account",
      html: `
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
          <td style="padding:32px;">
            <h2 style="margin:0 0 8px;color:#fff;font-size:20px;">Verify your email address</h2>
            <p style="margin:0 0 24px;color:#888;font-size:14px;">Hi ${toName}, please click the button below to verify your email and activate your account.</p>
            <a href="${verifyUrl}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">Verify Email Address</a>
            <p style="margin:24px 0 0;color:#555;font-size:12px;">This link expires in 24 hours. If you didn't create an account, ignore this email.</p>
            <hr style="margin:24px 0;border:none;border-top:1px solid #222;">
            <p style="margin:0;color:#444;font-size:11px;word-break:break-all;">Or copy this link: <a href="${verifyUrl}" style="color:#0ea5e9;">${verifyUrl}</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });

    if (error) {
      logger.error({ error, toEmail }, "Resend email failed");
      return classifyResendError(error);
    }

    logger.info({ toEmail }, "Verification email sent");
    return { sent: true };
  } catch (err) {
    logger.error({ err, toEmail }, "Email send error");
    return classifyResendError(err);
  }
}
