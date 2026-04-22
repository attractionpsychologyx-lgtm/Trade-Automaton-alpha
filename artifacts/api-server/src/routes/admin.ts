import { Router, type IRouter } from "express";
import bcrypt from "bcrypt";
import { eq, desc, count, and } from "drizzle-orm";
import { db, usersTable, apiKeysTable, tradeLogsTable, webhookLogsTable, plansTable, strategySettingsTable, paymentGatewaysTable, emailSettingsTable, businessSettingsTable } from "@workspace/db";
import { testSmtpConnection, invalidateEmailSettingsCache, invalidateBusinessSettingsCache, sendVerificationEmail } from "../lib/emailService";
import { requireAdmin } from "../middlewares/auth";
import { randomBytes } from "crypto";

const GATEWAY_DEFAULTS = [
  { name: "razorpay",          displayName: "Razorpay",           category: "india" },
  { name: "payu",              displayName: "PayU",               category: "india" },
  { name: "cashfree",          displayName: "Cashfree",           category: "india" },
  { name: "instamojo",         displayName: "Instamojo",          category: "india" },
  { name: "ccavenue",          displayName: "CCAvenue",           category: "india" },
  { name: "paypal",            displayName: "PayPal",             category: "international" },
  { name: "stripe",            displayName: "Stripe",             category: "international" },
  { name: "nowpayments",       displayName: "NOWPayments",        category: "crypto" },
  { name: "coinpayments",      displayName: "CoinPayments",       category: "crypto" },
  { name: "coingate",          displayName: "CoinGate",           category: "crypto" },
  { name: "binancepay",        displayName: "Binance Pay",        category: "crypto" },
  { name: "coinbase_commerce", displayName: "Coinbase Commerce",  category: "crypto" },
];

const router: IRouter = Router();

// ── Stats ────────────────────────────────────────────────────────────────────

router.get("/admin/stats", requireAdmin, async (req, res): Promise<void> => {
  const [totalUsers] = await db.select({ count: count() }).from(usersTable);
  const [activeTraders] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.tradingEnabled, true));
  const [subscribedUsers] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.isSubscribed, true));
  const [totalTrades] = await db.select({ count: count() }).from(tradeLogsTable);
  const [successfulTrades] = await db.select({ count: count() }).from(tradeLogsTable).where(eq(tradeLogsTable.status, "success"));
  const [totalWebhooks] = await db.select({ count: count() }).from(webhookLogsTable);
  const [connectedKeys] = await db.select({ count: count() }).from(apiKeysTable);

  res.json({
    totalUsers: Number(totalUsers.count),
    activeTraders: Number(activeTraders.count),
    subscribedUsers: Number(subscribedUsers.count),
    totalTrades: Number(totalTrades.count),
    successfulTrades: Number(successfulTrades.count),
    totalWebhooks: Number(totalWebhooks.count),
    connectedExchangeKeys: Number(connectedKeys.count),
  });
});

// ── Users ────────────────────────────────────────────────────────────────────

router.get("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const users = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      isAdmin: usersTable.isAdmin,
      isBanned: usersTable.isBanned,
      isEmailVerified: usersTable.isEmailVerified,
      isSubscribed: usersTable.isSubscribed,
      subscriptionPlan: usersTable.subscriptionPlan,
      tradingEnabled: usersTable.tradingEnabled,
      createdAt: usersTable.createdAt,
    })
    .from(usersTable)
    .orderBy(desc(usersTable.createdAt));

  res.json(users);
});

router.post("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const { name, email, password, isSubscribed, subscriptionPlan } = req.body as {
    name: string;
    email: string;
    password: string;
    isSubscribed?: boolean;
    subscriptionPlan?: string;
  };

  if (!name || !email || !password) {
    res.status(400).json({ error: "name, email and password are required" });
    return;
  }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
  if (existing) {
    res.status(400).json({ error: "Email already registered", message: "An account with this email already exists" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const [user] = await db
    .insert(usersTable)
    .values({
      name,
      email: email.toLowerCase(),
      passwordHash,
      isSubscribed: isSubscribed || false,
      subscriptionPlan: subscriptionPlan || null,
      subscriptionActivatedAt: isSubscribed ? new Date() : null,
    })
    .returning({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      isAdmin: usersTable.isAdmin,
      isBanned: usersTable.isBanned,
      isSubscribed: usersTable.isSubscribed,
      subscriptionPlan: usersTable.subscriptionPlan,
      tradingEnabled: usersTable.tradingEnabled,
      createdAt: usersTable.createdAt,
    });

  res.status(201).json(user);
});

router.patch("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const userId = parseInt(req.params.id as string, 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  const { isSubscribed, subscriptionPlan, tradingEnabled, isBanned, isAdmin } = req.body as {
    isSubscribed?: boolean;
    subscriptionPlan?: string | null;
    tradingEnabled?: boolean;
    isBanned?: boolean;
    isAdmin?: boolean;
  };

  const updateData: Partial<typeof usersTable.$inferInsert> = {};
  if (isSubscribed !== undefined) updateData.isSubscribed = isSubscribed;
  if (subscriptionPlan !== undefined) updateData.subscriptionPlan = subscriptionPlan;
  if (tradingEnabled !== undefined) updateData.tradingEnabled = tradingEnabled;
  if (isBanned !== undefined) updateData.isBanned = isBanned;
  if (isAdmin !== undefined) updateData.isAdmin = isAdmin;

  if (Object.keys(updateData).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(updateData)
    .where(eq(usersTable.id, userId))
    .returning({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      isAdmin: usersTable.isAdmin,
      isBanned: usersTable.isBanned,
      isSubscribed: usersTable.isSubscribed,
      subscriptionPlan: usersTable.subscriptionPlan,
      tradingEnabled: usersTable.tradingEnabled,
    });

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(user);
});

router.delete("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const userId = parseInt(req.params.id as string, 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  await db.delete(usersTable).where(eq(usersTable.id, userId));
  res.json({ success: true });
});

router.patch("/admin/users/:id/email", requireAdmin, async (req, res): Promise<void> => {
  const userId = parseInt(req.params.id as string, 10);
  if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

  const { email } = req.body as { email?: string };
  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "Valid email is required" });
    return;
  }

  const existing = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email.toLowerCase())).limit(1);
  if (existing.length > 0 && existing[0].id !== userId) {
    res.status(409).json({ error: "Email already in use by another account" });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set({ email: email.toLowerCase().trim(), isEmailVerified: false })
    .where(eq(usersTable.id, userId))
    .returning({ id: usersTable.id, name: usersTable.name, email: usersTable.email, isAdmin: usersTable.isAdmin, isBanned: usersTable.isBanned, isEmailVerified: usersTable.isEmailVerified, isSubscribed: usersTable.isSubscribed, subscriptionPlan: usersTable.subscriptionPlan, tradingEnabled: usersTable.tradingEnabled, createdAt: usersTable.createdAt });

  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json(user);
});

router.post("/admin/users/:id/verify-email", requireAdmin, async (req, res): Promise<void> => {
  const userId = parseInt(req.params.id as string, 10);
  if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

  await db
    .update(usersTable)
    .set({ isEmailVerified: true, emailVerificationToken: null, emailVerificationExpiry: null })
    .where(eq(usersTable.id, userId));

  res.json({ success: true, message: "Email marked as verified" });
});

router.post("/admin/users/:id/resend-verification", requireAdmin, async (req, res): Promise<void> => {
  const userId = parseInt(req.params.id as string, 10);
  if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  if (user.isEmailVerified) {
    res.json({ message: "Email is already verified" });
    return;
  }

  const token = randomBytes(32).toString("hex");
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db.update(usersTable).set({ emailVerificationToken: token, emailVerificationExpiry: expiry }).where(eq(usersTable.id, userId));
  await sendVerificationEmail(user.email, user.name, token);

  res.json({ message: `Verification email sent to ${user.email}` });
});

// ── Plans ────────────────────────────────────────────────────────────────────

router.get("/admin/plans", requireAdmin, async (req, res): Promise<void> => {
  const plans = await db.select().from(plansTable).orderBy(plansTable.priceMonthly);
  res.json(plans);
});

router.post("/admin/plans", requireAdmin, async (req, res): Promise<void> => {
  const { name, slug, description, priceMonthly, priceInr, durationDays, features, maxTrades, isActive } = req.body as {
    name: string;
    slug: string;
    description?: string;
    priceMonthly: number;
    priceInr?: number;
    durationDays?: number;
    features?: string[];
    maxTrades?: number;
    isActive?: boolean;
  };

  if (!name || !slug) {
    res.status(400).json({ error: "name and slug are required" });
    return;
  }

  const [plan] = await db
    .insert(plansTable)
    .values({
      name,
      slug,
      description: description || null,
      priceMonthly: priceMonthly || 0,
      priceInr: priceInr || 0,
      durationDays: durationDays || 30,
      features: features || [],
      maxTrades: maxTrades || null,
      isActive: isActive !== undefined ? isActive : true,
    })
    .returning();

  res.status(201).json(plan);
});

router.patch("/admin/plans/:id", requireAdmin, async (req, res): Promise<void> => {
  const planId = parseInt(req.params.id as string, 10);
  if (isNaN(planId)) {
    res.status(400).json({ error: "Invalid plan ID" });
    return;
  }

  const { name, description, priceMonthly, priceInr, durationDays, features, maxTrades, isActive } = req.body as {
    name?: string;
    description?: string;
    priceMonthly?: number;
    priceInr?: number;
    durationDays?: number;
    features?: string[];
    maxTrades?: number | null;
    isActive?: boolean;
  };

  const updateData: Partial<typeof plansTable.$inferInsert> = {};
  if (name !== undefined) updateData.name = name;
  if (description !== undefined) updateData.description = description;
  if (priceMonthly !== undefined) updateData.priceMonthly = priceMonthly;
  if (priceInr !== undefined) updateData.priceInr = priceInr;
  if (durationDays !== undefined) updateData.durationDays = durationDays;
  if (features !== undefined) updateData.features = features;
  if (maxTrades !== undefined) updateData.maxTrades = maxTrades;
  if (isActive !== undefined) updateData.isActive = isActive;

  const [plan] = await db
    .update(plansTable)
    .set(updateData)
    .where(eq(plansTable.id, planId))
    .returning();

  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  res.json(plan);
});

router.delete("/admin/plans/:id", requireAdmin, async (req, res): Promise<void> => {
  const planId = parseInt(req.params.id as string, 10);
  if (isNaN(planId)) {
    res.status(400).json({ error: "Invalid plan ID" });
    return;
  }

  await db.delete(plansTable).where(eq(plansTable.id, planId));
  res.json({ success: true });
});

// ── Strategy Settings ────────────────────────────────────────────────────────

router.get("/admin/strategy", requireAdmin, async (req, res): Promise<void> => {
  const [settings] = await db.select().from(strategySettingsTable).limit(1);
  if (!settings) {
    const [created] = await db.insert(strategySettingsTable).values({}).returning();
    res.json(created);
    return;
  }
  res.json(settings);
});

router.patch("/admin/strategy", requireAdmin, async (req, res): Promise<void> => {
  const { strategyName, description, tradingPairs, defaultQuantity, isActive } = req.body as {
    strategyName?: string;
    description?: string;
    tradingPairs?: string[];
    defaultQuantity?: string;
    isActive?: boolean;
  };

  const updateData: Partial<typeof strategySettingsTable.$inferInsert> = {};
  if (strategyName !== undefined) updateData.strategyName = strategyName;
  if (description !== undefined) updateData.description = description;
  if (tradingPairs !== undefined) updateData.tradingPairs = tradingPairs;
  if (defaultQuantity !== undefined) updateData.defaultQuantity = defaultQuantity;
  if (isActive !== undefined) updateData.isActive = isActive;

  const existing = await db.select().from(strategySettingsTable).limit(1);
  let settings;
  if (existing.length === 0) {
    [settings] = await db.insert(strategySettingsTable).values(updateData as typeof strategySettingsTable.$inferInsert).returning();
  } else {
    [settings] = await db.update(strategySettingsTable).set(updateData).where(eq(strategySettingsTable.id, existing[0].id)).returning();
  }

  res.json(settings);
});

// ── Admin: promote user to admin (first-time setup or self-promotion via env) ─

router.post("/admin/make-admin", async (req, res): Promise<void> => {
  const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
  if (!ADMIN_EMAIL) {
    res.status(403).json({ error: "ADMIN_EMAIL env var not set" });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set({ isAdmin: true })
    .where(eq(usersTable.email, ADMIN_EMAIL.toLowerCase()))
    .returning({ id: usersTable.id, email: usersTable.email, isAdmin: usersTable.isAdmin });

  if (!user) {
    res.status(404).json({ error: "User with ADMIN_EMAIL not found. Register first." });
    return;
  }

  res.json({ message: "Admin promoted", user });
});

// ── Email Settings (SMTP) ─────────────────────────────────────────────────────

router.get("/admin/email-settings", requireAdmin, async (_req, res): Promise<void> => {
  let [settings] = await db.select().from(emailSettingsTable).limit(1);
  if (!settings) {
    [settings] = await db.insert(emailSettingsTable).values({}).returning();
  }
  // Never return password in plaintext — return masked version
  res.json({ ...settings, password: settings.password ? "••••••••" : "" });
});

router.patch("/admin/email-settings", requireAdmin, async (req, res): Promise<void> => {
  const { host, port, secure, user, password, fromEmail, fromName, enabled } = req.body as {
    host?: string; port?: number; secure?: boolean; user?: string;
    password?: string; fromEmail?: string; fromName?: string; enabled?: boolean;
  };

  let [existing] = await db.select().from(emailSettingsTable).limit(1);
  if (!existing) {
    [existing] = await db.insert(emailSettingsTable).values({}).returning();
  }

  const patch: Partial<typeof emailSettingsTable.$inferInsert> = {};
  if (host !== undefined) patch.host = host;
  if (port !== undefined) patch.port = port;
  if (typeof secure === "boolean") patch.secure = secure;
  if (user !== undefined) patch.user = user;
  // Only update password if a new non-masked value is provided
  if (password !== undefined && password !== "" && password !== "••••••••") {
    patch.password = password;
  }
  if (fromEmail !== undefined) patch.fromEmail = fromEmail;
  if (fromName !== undefined) patch.fromName = fromName;
  if (typeof enabled === "boolean") patch.enabled = enabled;

  const [updated] = await db.update(emailSettingsTable).set(patch).where(eq(emailSettingsTable.id, existing.id)).returning();
  invalidateEmailSettingsCache();

  res.json({ ...updated, password: updated.password ? "••••••••" : "" });
});

router.post("/admin/email-settings/test", requireAdmin, async (req, res): Promise<void> => {
  const { to } = req.body as { to?: string };
  if (!to) {
    res.status(400).json({ error: "Recipient email required" });
    return;
  }
  const result = await testSmtpConnection(to);
  if (!result.sent) {
    res.status(result.configError ? 503 : 500).json({ success: false, message: result.message });
    return;
  }
  res.json({ success: true, message: result.message ?? "Test email sent!" });
});

// ── Payment Gateways ─────────────────────────────────────────────────────────

router.get("/admin/payment-gateways", requireAdmin, async (_req, res): Promise<void> => {
  // Seed defaults if not present
  for (const gw of GATEWAY_DEFAULTS) {
    const existing = await db.select({ id: paymentGatewaysTable.id })
      .from(paymentGatewaysTable)
      .where(eq(paymentGatewaysTable.name, gw.name))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(paymentGatewaysTable).values(gw);
    }
  }
  const gateways = await db.select().from(paymentGatewaysTable).orderBy(paymentGatewaysTable.id);
  res.json(gateways);
});

router.patch("/admin/payment-gateways/:name", requireAdmin, async (req, res): Promise<void> => {
  const { name } = req.params;
  const { enabled, apiKey, apiSecret, webhookSecret, extraConfig } = req.body as {
    enabled?: boolean;
    apiKey?: string;
    apiSecret?: string;
    webhookSecret?: string;
    extraConfig?: string;
  };

  const patch: Partial<typeof paymentGatewaysTable.$inferInsert> = {};
  if (typeof enabled === "boolean") patch.enabled = enabled;
  if (apiKey !== undefined) patch.apiKey = apiKey || null;
  if (apiSecret !== undefined) patch.apiSecret = apiSecret || null;
  if (webhookSecret !== undefined) patch.webhookSecret = webhookSecret || null;
  if (extraConfig !== undefined) patch.extraConfig = extraConfig || null;

  const [updated] = await db.update(paymentGatewaysTable)
    .set(patch)
    .where(eq(paymentGatewaysTable.name, name))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Gateway not found" });
    return;
  }

  res.json(updated);
});

// ── Admin: business / tax (GST) settings ─────────────────────────────────────
//
// Singleton config row read by the invoice generator. The first GET ensures
// a default row exists so the UI never has to handle "not yet created".

router.get("/admin/business-settings", requireAdmin, async (_req, res): Promise<void> => {
  let [row] = await db.select().from(businessSettingsTable).limit(1);
  if (!row) {
    [row] = await db.insert(businessSettingsTable).values({}).returning();
  }
  res.json(row);
});

router.patch("/admin/business-settings", requireAdmin, async (req, res): Promise<void> => {
  const allowedKeys = [
    "businessName", "businessAddress", "businessEmail", "businessPhone",
    "gstin", "panNumber", "hsnCode", "placeOfSupply",
    "gstEnabled", "gstRate", "pricesIncludeTax",
    "invoicePrefix", "invoiceFooter",
    "logoUrl", "faviconUrl",
  ] as const;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const k of allowedKeys) {
    if (k in body) patch[k] = body[k];
  }
  // Strict parsing for boolean-ish values: accept real booleans plus the
  // common string forms that arrive from HTML forms / JSON-stringified state.
  // Plain `!!value` would convert "false" → true and silently corrupt the
  // tax mode, so we explicitly handle string forms.
  const toBool = (v: unknown): boolean => {
    if (typeof v === "boolean") return v;
    if (typeof v === "string") return v.toLowerCase() === "true" || v === "1";
    if (typeof v === "number") return v !== 0;
    return false;
  };
  if ("gstEnabled" in patch) patch.gstEnabled = toBool(patch.gstEnabled);
  if ("pricesIncludeTax" in patch) patch.pricesIncludeTax = toBool(patch.pricesIncludeTax);

  // Strict numeric validation for the GST rate. Anything non-finite or
  // outside [0, 100] gets rejected — otherwise NaN can propagate into
  // payment activation and break invoice generation with a NUMERIC cast
  // error, blocking the whole subscription approval.
  if ("gstRate" in patch) {
    const n = Number(patch.gstRate);
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      res.status(400).json({ error: "gstRate must be a number between 0 and 100" });
      return;
    }
    patch.gstRate = n.toFixed(2);
  }

  let [row] = await db.select().from(businessSettingsTable).limit(1);
  if (!row) {
    [row] = await db.insert(businessSettingsTable).values(patch).returning();
  } else {
    [row] = await db.update(businessSettingsTable).set(patch).where(eq(businessSettingsTable.id, row.id)).returning();
  }
  invalidateBusinessSettingsCache();
  res.json(row);
});

export default router;
