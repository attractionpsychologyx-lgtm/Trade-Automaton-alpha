import { Router, type IRouter } from "express";
import bcrypt from "bcrypt";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { LoginUserBody } from "@workspace/api-zod";
import { sendVerificationEmail, sendPasswordResetEmail, sendWelcomeEmail, sendPasswordChangedEmail } from "../lib/emailService";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

function generateVerificationToken(): string {
  return randomBytes(32).toString("hex");
}

router.post("/auth/register", async (req, res): Promise<void> => {
  const { name, email, password } = req.body as { name?: string; email?: string; password?: string };

  if (!name || !email || !password) {
    res.status(400).json({ error: "Missing fields", message: "Name, email and password are required" });
    return;
  }

  if (password.length < 8) {
    res.status(400).json({ error: "Weak password", message: "Password must be at least 8 characters" });
    return;
  }

  const existing = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email.toLowerCase())).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "Already registered", message: "An account with this email already exists" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const verificationToken = generateVerificationToken();
  const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const [user] = await db
    .insert(usersTable)
    .values({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      isAdmin: false,
      isBanned: false,
      isSubscribed: false,
      tradingEnabled: false,
      isEmailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpiry: verificationExpiry,
    })
    .returning();

  const emailResult = await sendVerificationEmail(user.email, user.name, verificationToken);

  req.session.userId = user.id;

  await new Promise<void>((resolve, reject) => {
    req.session.save((err) => { if (err) reject(err); else resolve(); });
  });

  res.status(201).json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      isEmailVerified: user.isEmailVerified,
      isSubscribed: user.isSubscribed,
      tradingEnabled: user.tradingEnabled,
      selectedAlgorithm: user.selectedAlgorithm,
      createdAt: user.createdAt,
    },
    emailSent: emailResult.sent,
    emailConfigError: emailResult.configError ?? false,
    message: emailResult.sent
      ? "Account created successfully. Please check your email to verify your account."
      : "Account created successfully. Email verification is temporarily unavailable — an admin can verify your email from the admin panel.",
  });
});

router.get("/auth/verify-email", async (req, res): Promise<void> => {
  const { token } = req.query as { token?: string };

  if (!token) {
    res.status(400).json({ error: "Missing token", message: "Verification token is required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.emailVerificationToken, token));

  if (!user) {
    res.status(400).json({ error: "Invalid token", message: "This verification link is invalid or has already been used" });
    return;
  }

  if (user.isEmailVerified) {
    res.json({ message: "Email already verified", alreadyVerified: true });
    return;
  }

  if (user.emailVerificationExpiry && new Date() > user.emailVerificationExpiry) {
    res.status(400).json({ error: "Expired token", message: "This verification link has expired. Please request a new one." });
    return;
  }

  await db
    .update(usersTable)
    .set({
      isEmailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpiry: null,
    })
    .where(eq(usersTable.id, user.id));

  // Fire-and-forget welcome email — never block the verify response on
  // SMTP, and never fail verification if the email send errors.
  void sendWelcomeEmail(user.email, user.name).catch(() => {});

  res.json({ message: "Email verified successfully! You can now use all features.", success: true });
});

router.post("/auth/resend-verification", async (req, res): Promise<void> => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Unauthorized", message: "You must be logged in" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId));

  if (!user) {
    res.status(404).json({ error: "Not found", message: "User not found" });
    return;
  }

  if (user.isEmailVerified) {
    res.json({ message: "Email is already verified" });
    return;
  }

  const verificationToken = generateVerificationToken();
  const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db
    .update(usersTable)
    .set({ emailVerificationToken: verificationToken, emailVerificationExpiry: verificationExpiry })
    .where(eq(usersTable.id, user.id));

  const result = await sendVerificationEmail(user.email, user.name, verificationToken);

  if (!result.sent) {
    if (result.configError) {
      res.status(503).json({
        error: "email_config_error",
        message: "Email service is not configured yet. Your account is ready — ask the admin to verify your email manually from the admin panel.",
      });
    } else {
      res.status(500).json({ error: "email_failed", message: "Failed to send verification email. Please try again later." });
    }
    return;
  }

  res.json({ message: "Verification email sent! Please check your inbox." });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", message: parsed.error.message });
    return;
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));

  if (!user) {
    res.status(401).json({ error: "Invalid credentials", message: "Email or password is incorrect" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials", message: "Email or password is incorrect" });
    return;
  }

  req.session.userId = user.id;

  await new Promise<void>((resolve, reject) => {
    req.session.save((err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      isEmailVerified: user.isEmailVerified,
      isSubscribed: user.isSubscribed,
      tradingEnabled: user.tradingEnabled,
      selectedAlgorithm: user.selectedAlgorithm,
      createdAt: user.createdAt,
    },
    message: "Login successful",
  });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  req.session.destroy(() => {
    res.json({ message: "Logged out successfully" });
  });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId));

  if (!user) {
    req.session.destroy(() => {});
    res.status(401).json({ error: "Unauthorized", message: "User not found" });
    return;
  }

  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    isAdmin: user.isAdmin,
    isBanned: user.isBanned,
    isEmailVerified: user.isEmailVerified,
    isSubscribed: user.isSubscribed,
    tradingEnabled: user.tradingEnabled,
    selectedAlgorithm: user.selectedAlgorithm,
    createdAt: user.createdAt,
    // Billing fields — used by the /checkout page to pre-fill the address
    // form for returning customers. Safe to expose since the user owns this
    // data; we already gate on session ownership above.
    billingName: user.billingName,
    billingAddress: user.billingAddress,
    billingCity: user.billingCity,
    userState: user.userState,
    billingPostalCode: user.billingPostalCode,
    userCountry: user.userCountry,
  });
});

router.post("/auth/change-password", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "Missing fields", message: "Current and new password are required" });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: "Weak password", message: "New password must be at least 8 characters" });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: "Same password", message: "New password must be different from current password" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "Not found", message: "User not found" });
    return;
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Wrong password", message: "Current password is incorrect" });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.update(usersTable)
    .set({ passwordHash, passwordResetToken: null, passwordResetExpiry: null })
    .where(eq(usersTable.id, userId));

  // Security alert (fire-and-forget) — tells the user their password just
  // changed so they notice unauthorized changes.
  void sendPasswordChangedEmail(user.email, user.name).catch(() => {});

  res.json({ message: "Password changed successfully" });
});

router.post("/auth/forgot-password", async (req, res): Promise<void> => {
  const { email } = req.body as { email?: string };

  if (!email) {
    res.status(400).json({ message: "Email is required" });
    return;
  }

  const [user] = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase().trim()))
    .limit(1);

  if (user) {
    const token = generateVerificationToken();
    const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db
      .update(usersTable)
      .set({ passwordResetToken: token, passwordResetExpiry: expiry })
      .where(eq(usersTable.id, user.id));

    await sendPasswordResetEmail(user.email, user.name, token);
  }

  // Always return success to prevent email enumeration
  res.json({ message: "If an account with that email exists, we've sent a reset link." });
});

router.post("/auth/reset-password", async (req, res): Promise<void> => {
  const { token, password } = req.body as { token?: string; password?: string };

  if (!token || !password) {
    res.status(400).json({ message: "Token and new password are required" });
    return;
  }

  if (password.length < 8) {
    res.status(400).json({ message: "Password must be at least 8 characters" });
    return;
  }

  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      passwordResetExpiry: usersTable.passwordResetExpiry,
    })
    .from(usersTable)
    .where(eq(usersTable.passwordResetToken, token))
    .limit(1);

  if (!user || !user.passwordResetExpiry || user.passwordResetExpiry < new Date()) {
    res.status(400).json({ message: "Reset link is invalid or has expired" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await db
    .update(usersTable)
    .set({ passwordHash, passwordResetToken: null, passwordResetExpiry: null })
    .where(eq(usersTable.id, user.id));

  void sendPasswordChangedEmail(user.email, user.name).catch(() => {});

  res.json({ message: "Password updated successfully" });
});

export default router;
