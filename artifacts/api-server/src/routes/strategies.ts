import { Router, type IRouter } from "express";
import { eq, and, count, sql, isNotNull } from "drizzle-orm";
import { randomBytes } from "crypto";
import { db, strategiesTable, userStrategiesTable, strategySettingsTable, usersTable, tradeLogsTable } from "@workspace/db";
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

  const strategies = await db.select().from(strategiesTable).where(eq(strategiesTable.isActive, true));

  const subscriptions = await db
    .select({ strategyId: userStrategiesTable.strategyId })
    .from(userStrategiesTable)
    .where(eq(userStrategiesTable.userId, userId));

  const subscribedIds = new Set(subscriptions.map(s => s.strategyId));

  const result = strategies.map(s => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    description: s.description,
    tradingPair: s.tradingPair,
    timeframe: s.timeframe,
    defaultQuantity: s.defaultQuantity,
    isActive: s.isActive,
    isSubscribed: subscribedIds.has(s.id),
    webhookUrl: `/api/webhook/tradingview/${s.slug}`,
    createdAt: s.createdAt,
  }));

  res.json(result);
});

router.post("/strategies/:id/subscribe", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }

  const [strategy] = await db
    .select()
    .from(strategiesTable)
    .where(and(eq(strategiesTable.id, strategyId), eq(strategiesTable.isActive, true)))
    .limit(1);

  if (!strategy) {
    res.status(404).json({ error: "Strategy not found or inactive" });
    return;
  }

  // Enforce ONE-strategy-per-user atomically using INSERT ... ON CONFLICT
  // (user_id) DO UPDATE. The `user_strategies_user_unique_idx` unique index
  // is the conflict target, so two concurrent subscribe calls can never create
  // two rows for the same user — the loser of the race transparently overwrites
  // the row instead of erroring.
  //
  // `xmax = 0` after RETURNING tells us whether the row was newly inserted
  // (true) or updated from a prior subscription (false), which we surface as
  // the `switched` flag for the client.
  const inserted = await db
    .insert(userStrategiesTable)
    .values({ userId, strategyId })
    .onConflictDoUpdate({
      target: userStrategiesTable.userId,
      set: { strategyId, subscribedAt: new Date() },
    })
    .returning({
      id: userStrategiesTable.id,
      strategyId: userStrategiesTable.strategyId,
      wasInsert: sql<boolean>`xmax = 0`,
    });

  const row = inserted[0];
  const switched = row && !row.wasInsert;
  res.status(switched || row ? 201 : 200).json({
    message: switched ? "Switched subscription to new strategy" : "Subscribed successfully",
    switched: !!switched,
  });
});

router.delete("/strategies/:id/unsubscribe", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const strategyId = parseInt(req.params.id as string, 10);
  if (isNaN(strategyId)) {
    res.status(400).json({ error: "Invalid strategy ID" });
    return;
  }

  await db
    .delete(userStrategiesTable)
    .where(and(eq(userStrategiesTable.userId, userId), eq(userStrategiesTable.strategyId, strategyId)));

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

  const subscribedUsers = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.isSubscribed, true));

  if (subscribedUsers.length > 0) {
    await db.insert(userStrategiesTable).values(
      subscribedUsers.map(u => ({ userId: u.id, strategyId: newStrategy.id }))
    ).onConflictDoNothing();
  }
}

export default router;
