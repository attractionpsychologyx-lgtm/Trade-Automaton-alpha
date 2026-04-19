import { Router, type IRouter } from "express";
import { eq, and, count, sql, isNotNull } from "drizzle-orm";
import { randomBytes } from "crypto";
import { db, strategiesTable, userStrategiesTable, strategySettingsTable, usersTable, tradeLogsTable, apiKeysTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

function generateWebhookSecret(): string {
  return randomBytes(32).toString("hex");
}

const SLUG_PATTERN = /^[a-z0-9-]+$/;

function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

type StrategyRow = typeof strategiesTable.$inferSelect;

function withWebhookUrl(strategy: StrategyRow) {
  return {
    ...strategy,
    webhookUrl: `/api/webhook/tradingview/${strategy.slug}`,
  };
}

async function withStats(strategy: StrategyRow) {
  const [subscriberRow, tradeRow] = await Promise.all([
    db
      .select({ total: count() })
      .from(userStrategiesTable)
      .where(eq(userStrategiesTable.strategyId, strategy.id)),
    db
      .select({
        total: count(),
        successful: sql<number>`count(*) filter (where ${tradeLogsTable.status} = 'success')`.mapWith(Number),
      })
      .from(tradeLogsTable)
      .where(eq(tradeLogsTable.strategyId, strategy.id)),
  ]);
  const totalTrades = tradeRow[0]?.total ?? 0;
  const successfulTrades = tradeRow[0]?.successful ?? 0;
  return {
    ...withWebhookUrl(strategy),
    subscriberCount: subscriberRow[0]?.total ?? 0,
    totalTrades,
    successRate: totalTrades > 0 ? Math.round((successfulTrades / totalTrades) * 100) : null,
  };
}

// ── Admin: Strategy CRUD ──────────────────────────────────────────────────────

router.get("/admin/strategies", requireAdmin, async (_req, res): Promise<void> => {
  const strategies = await db.select().from(strategiesTable).orderBy(strategiesTable.createdAt);

  const [subscriberRows, tradeRows] = await Promise.all([
    db
      .select({ strategyId: userStrategiesTable.strategyId, total: count() })
      .from(userStrategiesTable)
      .groupBy(userStrategiesTable.strategyId),
    db
      .select({
        strategyId: tradeLogsTable.strategyId,
        total: count(),
        successful: sql<number>`count(*) filter (where ${tradeLogsTable.status} = 'success')`.mapWith(Number),
      })
      .from(tradeLogsTable)
      .where(isNotNull(tradeLogsTable.strategyId))
      .groupBy(tradeLogsTable.strategyId),
  ]);

  const subscriberMap = new Map(subscriberRows.map(r => [r.strategyId, r.total]));
  const tradeMap = new Map(tradeRows.map(r => [r.strategyId, { total: r.total, successful: r.successful }]));

  const result = strategies.map(s => {
    const tradeStats = tradeMap.get(s.id);
    const totalTrades = tradeStats?.total ?? 0;
    const successfulTrades = tradeStats?.successful ?? 0;
    return {
      ...withWebhookUrl(s),
      subscriberCount: subscriberMap.get(s.id) ?? 0,
      totalTrades,
      successRate: totalTrades > 0 ? Math.round((successfulTrades / totalTrades) * 100) : null,
    };
  });

  res.json(result);
});

/**
 * Whitelist of admin-editable "past performance" override fields.
 * These flow through `applyOverrideFields` on both create and update so that
 * exactly the same validation/normalisation runs for either operation.
 */
const OVERRIDE_NUMERIC_FIELDS = [
  "overrideWinRate",
  "overrideTotalPnl",
  "overrideAveragePnl",
  "overrideBestTradePnl",
  "overrideWorstTradePnl",
  "overrideMaxDrawdown",
  "overrideMaxDrawdownPercent",
] as const;
const OVERRIDE_INT_FIELDS = [
  "overrideTotalTrades",
  "overrideClosedTrades",
  "overrideWinningTrades",
  "overrideLosingTrades",
] as const;

/**
 * Validate and apply override fields. Throws an Error (caller maps to 400)
 * when a field is present but contains a non-numeric value, instead of
 * silently dropping it. Empty string and null both clear the override.
 */
function applyOverrideFields(
  src: Record<string, unknown>,
  target: Partial<typeof strategiesTable.$inferInsert>,
): void {
  const setNull = (f: string) => { (target as Record<string, unknown>)[f] = null; };

  for (const f of OVERRIDE_INT_FIELDS) {
    if (!(f in src)) continue;
    const v = src[f];
    if (v === null || v === "") { setNull(f); continue; }
    if (typeof v === "number" && Number.isFinite(v)) {
      (target as Record<string, unknown>)[f] = Math.trunc(v);
      continue;
    }
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) {
      (target as Record<string, unknown>)[f] = Math.trunc(Number(v));
      continue;
    }
    throw new Error(`Invalid value for ${f}: must be an integer or null`);
  }
  for (const f of OVERRIDE_NUMERIC_FIELDS) {
    if (!(f in src)) continue;
    const v = src[f];
    if (v === null || v === "") { setNull(f); continue; }
    if (typeof v === "number" && Number.isFinite(v)) {
      (target as Record<string, unknown>)[f] = v.toString();
      continue;
    }
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) {
      (target as Record<string, unknown>)[f] = v.trim();
      continue;
    }
    throw new Error(`Invalid value for ${f}: must be a number or null`);
  }
}

router.post("/admin/strategies", requireAdmin, async (req, res): Promise<void> => {
  const body = req.body as Record<string, unknown>;
  const name = body.name as string | undefined;
  const slug = body.slug as string | undefined;
  const description = body.description as string | undefined;
  const tradingPair = body.tradingPair as string | undefined;
  const timeframe = body.timeframe as string | undefined;
  const defaultQuantity = body.defaultQuantity as string | undefined;
  const isActive = body.isActive as boolean | undefined;

  if (!name || !slug) {
    res.status(400).json({ error: "name and slug are required" });
    return;
  }

  if (!isValidSlug(slug)) {
    res.status(400).json({ error: "slug must contain only lowercase letters, numbers, and hyphens" });
    return;
  }

  const webhookSecret = generateWebhookSecret();

  const insertData: typeof strategiesTable.$inferInsert = {
    name,
    slug,
    description: description || null,
    tradingPair: tradingPair || null,
    timeframe: timeframe || null,
    defaultQuantity: defaultQuantity || "1",
    webhookSecret,
    isActive: isActive !== undefined ? isActive : true,
  };
  try {
    applyOverrideFields(body, insertData);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Invalid override field" });
    return;
  }

  const [strategy] = await db.insert(strategiesTable).values(insertData).returning();

  res.status(201).json(await withStats(strategy));
});

router.patch("/admin/strategies/:id", requireAdmin, async (req, res): Promise<void> => {
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const name = body.name as string | undefined;
  const slug = body.slug as string | undefined;
  const description = body.description as string | undefined;
  const tradingPair = body.tradingPair as string | undefined;
  const timeframe = body.timeframe as string | undefined;
  const defaultQuantity = body.defaultQuantity as string | undefined;
  const isActive = body.isActive as boolean | undefined;

  if (slug !== undefined && !isValidSlug(slug)) {
    res.status(400).json({ error: "slug must contain only lowercase letters, numbers, and hyphens" });
    return;
  }

  const updateData: Partial<typeof strategiesTable.$inferInsert> = {};
  if (name !== undefined) updateData.name = name;
  if (slug !== undefined) updateData.slug = slug;
  if (description !== undefined) updateData.description = description;
  if (tradingPair !== undefined) updateData.tradingPair = tradingPair;
  if (timeframe !== undefined) updateData.timeframe = timeframe;
  if (defaultQuantity !== undefined) updateData.defaultQuantity = defaultQuantity;
  if (isActive !== undefined) updateData.isActive = isActive;
  try {
    applyOverrideFields(body, updateData);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Invalid override field" });
    return;
  }

  if (Object.keys(updateData).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [strategy] = await db
    .update(strategiesTable)
    .set(updateData)
    .where(eq(strategiesTable.id, strategyId))
    .returning();

  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  res.json(await withStats(strategy));
});

router.post("/admin/strategies/:id/regenerate-secret", requireAdmin, async (req, res): Promise<void> => {
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }

  const webhookSecret = generateWebhookSecret();

  const [strategy] = await db
    .update(strategiesTable)
    .set({ webhookSecret })
    .where(eq(strategiesTable.id, strategyId))
    .returning();

  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  res.json(await withStats(strategy));
});

router.delete("/admin/strategies/:id", requireAdmin, async (req, res): Promise<void> => {
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }

  await db.delete(strategiesTable).where(eq(strategiesTable.id, strategyId));
  res.json({ success: true });
});

// ── User: Browse and Subscribe to Strategies ─────────────────────────────────

router.get("/strategies", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  // Fetch strategies, the caller's connected accounts, and the caller's
  // current per-account subscriptions in parallel.
  const [strategies, userKeys, mySubs] = await Promise.all([
    db.select().from(strategiesTable).where(eq(strategiesTable.isActive, true)),
    db
      .select({
        id: apiKeysTable.id,
        label: apiKeysTable.label,
        maskedApiKey: apiKeysTable.maskedApiKey,
        exchange: apiKeysTable.exchange,
      })
      .from(apiKeysTable)
      .where(eq(apiKeysTable.userId, userId)),
    db
      .select({
        strategyId: userStrategiesTable.strategyId,
        apiKeyId: userStrategiesTable.apiKeyId,
        pendingEntry: userStrategiesTable.pendingEntry,
        pendingReason: userStrategiesTable.pendingReason,
      })
      .from(userStrategiesTable)
      .where(eq(userStrategiesTable.userId, userId)),
  ]);

  const keysById = new Map(userKeys.map(k => [k.id, k]));
  const subsByStrategy = new Map<number, Array<{ apiKeyId: number; label: string | null; maskedApiKey: string; exchange: string; pendingEntry: boolean; pendingReason: string | null }>>();
  for (const sub of mySubs) {
    const key = keysById.get(sub.apiKeyId);
    if (!key) continue;
    if (!subsByStrategy.has(sub.strategyId)) subsByStrategy.set(sub.strategyId, []);
    subsByStrategy.get(sub.strategyId)!.push({
      apiKeyId: key.id,
      label: key.label,
      maskedApiKey: key.maskedApiKey,
      exchange: key.exchange,
      pendingEntry: sub.pendingEntry,
      pendingReason: sub.pendingReason,
    });
  }

  const result = strategies.map(s => {
    const accounts = subsByStrategy.get(s.id) ?? [];
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      tradingPair: s.tradingPair,
      timeframe: s.timeframe,
      defaultQuantity: s.defaultQuantity,
      isActive: s.isActive,
      isSubscribed: accounts.length > 0,
      subscribedAccounts: accounts,
      webhookUrl: `/api/webhook/tradingview/${s.slug}`,
      createdAt: s.createdAt,
    };
  });

  res.json(result);
});

router.post("/strategies/:id/subscribe", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }

  const body = req.body as { apiKeyId?: unknown };
  const apiKeyId = typeof body.apiKeyId === "number"
    ? body.apiKeyId
    : (typeof body.apiKeyId === "string" && /^\d+$/.test(body.apiKeyId) ? Number(body.apiKeyId) : NaN);
  if (!Number.isInteger(apiKeyId) || apiKeyId <= 0) {
    res.status(400).json({ error: "apiKeyId is required — pick which connected exchange account to use" });
    return;
  }

  // Run the validate + upsert in a single transaction so concurrent subscribe
  // calls for the same account can't race against each other.
  try {
    const result = await db.transaction(async (tx) => {
      const [strategy] = await tx
        .select({
          id: strategiesTable.id,
          lastSignalAction: strategiesTable.lastSignalAction,
          lastSignalAt: strategiesTable.lastSignalAt,
        })
        .from(strategiesTable)
        .where(and(eq(strategiesTable.id, strategyId), eq(strategiesTable.isActive, true)))
        .limit(1);
      if (!strategy) throw Object.assign(new Error("not_found"), { __status: 404 });

      // Verify the api key belongs to the caller (and exists). We lock the
      // row so a concurrent DELETE /api-keys/:id can't pull it from under us.
      const [key] = await tx
        .select({ id: apiKeysTable.id })
        .from(apiKeysTable)
        .where(and(eq(apiKeysTable.id, apiKeyId), eq(apiKeysTable.userId, userId)))
        .for("update")
        .limit(1);
      if (!key) throw Object.assign(new Error("bad_key"), { __status: 400 });

      // Mid-trade safety gate: if the strategy has emitted a signal in the
      // recent past, this new subscriber probably missed the entry — taking
      // the next signal (likely an exit) would create an opposite-direction
      // position. Mark them as `pendingEntry` and let them clear it manually
      // from the UI when ready.
      const STALE_AFTER_DAYS = 7;
      const isInFlight = !!strategy.lastSignalAction
        && !!strategy.lastSignalAt
        && (Date.now() - strategy.lastSignalAt.getTime()) < STALE_AFTER_DAYS * 24 * 60 * 60 * 1000;
      const pendingReason = isInFlight
        ? `Strategy is currently mid-trade (last signal: ${strategy.lastSignalAction?.toUpperCase()}). Waiting for you to start manually.`
        : null;

      // Atomic upsert: one strategy per account is enforced by the unique
      // index on apiKeyId; if the account is already subscribed (to either
      // this or another strategy) we just overwrite the strategyId and bump
      // the timestamp. xmax = 0 ⇒ this row is brand new.
      const inserted = await tx
        .insert(userStrategiesTable)
        .values({
          userId,
          strategyId,
          apiKeyId,
          pendingEntry: isInFlight,
          pendingReason,
        })
        .onConflictDoUpdate({
          target: userStrategiesTable.apiKeyId,
          set: {
            strategyId,
            subscribedAt: new Date(),
            pendingEntry: isInFlight,
            pendingReason,
          },
        })
        .returning({
          strategyId: userStrategiesTable.strategyId,
          pendingEntry: userStrategiesTable.pendingEntry,
          pendingReason: userStrategiesTable.pendingReason,
          wasInsert: sql<boolean>`xmax = 0`,
        });

      return inserted[0];
    });

    const switched = result && !result.wasInsert;
    res.status(201).json({
      message: switched ? "Switched account to new strategy" : "Account subscribed successfully",
      switched: !!switched,
      apiKeyId,
      strategyId,
    });
  } catch (err) {
    const e = err as { __status?: number; message?: string };
    if (e.__status === 404) { res.status(404).json({ error: "Strategy not found or inactive" }); return; }
    if (e.__status === 400) { res.status(400).json({ error: "That exchange account does not belong to you" }); return; }
    throw err;
  }
});

/**
 * Clear the mid-trade safety gate for a subscription. The user is
 * acknowledging that the strategy may already be in flight and that the
 * NEXT signal might put them on the opposite side of where they expect.
 * UI should show a clear warning before calling this.
 */
router.post("/strategies/:id/activate", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }
  const body = req.body as { apiKeyId?: unknown };
  const apiKeyId = typeof body.apiKeyId === "number"
    ? body.apiKeyId
    : (typeof body.apiKeyId === "string" && /^\d+$/.test(body.apiKeyId) ? Number(body.apiKeyId) : NaN);
  if (!Number.isInteger(apiKeyId) || apiKeyId <= 0) {
    res.status(400).json({ error: "apiKeyId is required" });
    return;
  }

  const result = await db
    .update(userStrategiesTable)
    .set({ pendingEntry: false, pendingReason: null })
    .where(and(
      eq(userStrategiesTable.userId, userId),
      eq(userStrategiesTable.strategyId, strategyId),
      eq(userStrategiesTable.apiKeyId, apiKeyId),
    ))
    .returning({ id: userStrategiesTable.id });

  if (result.length === 0) {
    res.status(404).json({ error: "Subscription not found" });
    return;
  }
  res.json({ message: "Subscription activated — next signal will execute" });
});

router.delete("/strategies/:id/unsubscribe", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }
  const apiKeyIdRaw = (req.query.apiKeyId ?? (req.body as { apiKeyId?: unknown })?.apiKeyId);
  const apiKeyId = typeof apiKeyIdRaw === "number"
    ? apiKeyIdRaw
    : (typeof apiKeyIdRaw === "string" && /^\d+$/.test(apiKeyIdRaw) ? Number(apiKeyIdRaw) : NaN);
  if (!Number.isInteger(apiKeyId) || apiKeyId <= 0) {
    res.status(400).json({ error: "apiKeyId query parameter is required" });
    return;
  }

  await db
    .delete(userStrategiesTable)
    .where(and(
      eq(userStrategiesTable.userId, userId),
      eq(userStrategiesTable.strategyId, strategyId),
      eq(userStrategiesTable.apiKeyId, apiKeyId),
    ));

  res.json({ message: "Unsubscribed successfully" });
});

// ── Bootstrap: Create default strategy from legacy settings ───────────────────

export async function bootstrapDefaultStrategy(): Promise<void> {
  const existing = await db.select({ id: strategiesTable.id }).from(strategiesTable).limit(1);
  if (existing.length > 0) return;

  const [settings] = await db.select().from(strategySettingsTable).limit(1);
  if (!settings) return;

  const name = settings.strategyName || "Default Strategy";
  const slug = name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

  const [newStrategy] = await db.insert(strategiesTable).values({
    name,
    slug,
    description: settings.description || null,
    tradingPair: settings.tradingPairs?.[0] || null,
    defaultQuantity: settings.defaultQuantity,
    webhookSecret: generateWebhookSecret(),
    isActive: settings.isActive,
  }).returning();

  if (!newStrategy) return;

  // Auto-subscribe each previously-active user's FIRST connected account to
  // the new default strategy. The unique-on-apiKeyId constraint means we
  // don't subscribe more than once per account.
  const subscribedUsersWithKeys = await db
    .select({ userId: usersTable.id, apiKeyId: apiKeysTable.id })
    .from(usersTable)
    .innerJoin(apiKeysTable, eq(apiKeysTable.userId, usersTable.id))
    .where(eq(usersTable.isSubscribed, true));

  const seen = new Set<number>();
  const rows = subscribedUsersWithKeys
    .filter(r => { if (seen.has(r.userId)) return false; seen.add(r.userId); return true; })
    .map(r => ({ userId: r.userId, strategyId: newStrategy.id, apiKeyId: r.apiKeyId }));
  if (rows.length > 0) {
    await db.insert(userStrategiesTable).values(rows).onConflictDoNothing();
  }
}

export default router;
