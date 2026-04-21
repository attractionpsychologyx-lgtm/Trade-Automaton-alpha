import { Router, type IRouter } from "express";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, apiKeysTable, usersTable } from "@workspace/db";
import { SaveApiKeyBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { encrypt, decrypt, maskApiKey } from "../lib/crypto";
import { verifyExchangeKey, isSupportedExchange } from "../lib/exchanges";

const router: IRouter = Router();

/**
 * Hard cap on connected exchange accounts per user. Trade signals fan out
 * across every connected key so signals execute on every account in parallel.
 */
const MAX_API_KEYS_PER_USER = 3;

interface ApiKeyDto {
  id: number;
  label: string | null;
  exchange: string;
  maskedApiKey: string;
  tradeQuantity: string | null;
  isPaused: boolean;
  maxDailyLoss: string | null;
  createdAt: Date;
}

function toDto(k: typeof apiKeysTable.$inferSelect): ApiKeyDto {
  return {
    id: k.id,
    label: k.label,
    exchange: k.exchange,
    maskedApiKey: k.maskedApiKey,
    tradeQuantity: k.tradeQuantity,
    isPaused: k.isPaused,
    maxDailyLoss: k.maxDailyLoss,
    createdAt: k.createdAt,
  };
}

/**
 * Validate and normalise a per-account quantity submitted by the user.
 * Returns a numeric string suitable for the numeric(18,8) column, or null
 * if the field was omitted (caller can leave the column NULL to fall back
 * to the user-level default).
 */
function parseTradeQuantity(raw: unknown): { value: string | null; error?: string } {
  if (raw === undefined || raw === null || raw === "") return { value: null };
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    return { value: null, error: "Trade quantity must be a positive number" };
  }
  if (n > 1e9) {
    return { value: null, error: "Trade quantity is unreasonably large" };
  }
  // Trim trailing zeros to keep the stored representation tidy.
  return { value: n.toString() };
}

// ─── Legacy single-key endpoints (kept for backwards compatibility with the
//     auto-generated typed React client). They operate on the user's FIRST
//     connected key for read/verify/delete and UPSERT for save. The new
//     multi-key endpoints below are what the UI now uses.
// ─────────────────────────────────────────────────────────────────────────────

router.get("/api-keys", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId))
    .orderBy(asc(apiKeysTable.createdAt))
    .limit(1);

  if (!apiKey) {
    res.json({ hasApiKey: false, maskedApiKey: null, exchange: null, createdAt: null });
    return;
  }

  res.json({
    hasApiKey: true,
    maskedApiKey: apiKey.maskedApiKey,
    exchange: apiKey.exchange,
    createdAt: apiKey.createdAt,
  });
});

router.post("/api-keys", requireAuth, async (req, res): Promise<void> => {
  // Legacy single-key endpoint: REPLACES the user's first key (preserves
  // pre-multi-key client behaviour). New UI calls POST /api-keys/add.
  const userId = req.session.userId!;
  const parsed = SaveApiKeyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", message: parsed.error.message });
    return;
  }
  const { apiKey, apiSecret, exchange } = parsed.data;

  const encryptedApiKey = encrypt(apiKey);
  const encryptedApiSecret = encrypt(apiSecret);
  const masked = maskApiKey(apiKey);

  const [existing] = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId))
    .orderBy(asc(apiKeysTable.createdAt))
    .limit(1);

  let savedKey;
  if (existing) {
    [savedKey] = await db
      .update(apiKeysTable)
      .set({ encryptedApiKey, encryptedApiSecret, maskedApiKey: masked, exchange: exchange || "delta_exchange" })
      .where(eq(apiKeysTable.id, existing.id))
      .returning();
  } else {
    [savedKey] = await db
      .insert(apiKeysTable)
      .values({ userId, encryptedApiKey, encryptedApiSecret, maskedApiKey: masked, exchange: exchange || "delta_exchange" })
      .returning();
  }

  res.json({
    hasApiKey: true,
    maskedApiKey: savedKey.maskedApiKey,
    exchange: savedKey.exchange,
    createdAt: savedKey.createdAt,
  });
});

router.delete("/api-keys", requireAuth, async (req, res): Promise<void> => {
  // LEGACY: deletes ALL of the caller's connected exchange accounts. Pre-multi-key
  // clients only ever owned one key, so this matched the user's mental model.
  // The new UI calls DELETE /api-keys/:id for per-account removal.
  const userId = req.session.userId!;
  await db.delete(apiKeysTable).where(eq(apiKeysTable.userId, userId));
  res.json({ message: "API keys deleted successfully" });
});

router.post("/api-keys/verify", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId))
    .orderBy(asc(apiKeysTable.createdAt))
    .limit(1);

  if (!apiKey) {
    res.status(400).json({ valid: false, message: "No API keys configured. Please add your API keys first.", balance: null });
    return;
  }

  const decryptedKey = decrypt(apiKey.encryptedApiKey);
  const decryptedSecret = decrypt(apiKey.encryptedApiSecret);
  const result = await verifyExchangeKey(apiKey.exchange, decryptedKey, decryptedSecret);

  res.json({ valid: result.success, message: result.message, balance: result.balance || null });
});

// ─── Multi-key endpoints (used by the new UI) ───────────────────────────────

/** List all of the calling user's connected exchange accounts (max 3). */
router.get("/api-keys/list", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const rows = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId))
    .orderBy(asc(apiKeysTable.createdAt));

  res.json({
    keys: rows.map(toDto),
    limit: MAX_API_KEYS_PER_USER,
    used: rows.length,
    canAddMore: rows.length < MAX_API_KEYS_PER_USER,
  });
});

/** Add a NEW exchange account (does not replace existing ones). */
router.post("/api-keys/add", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const parsed = SaveApiKeyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", message: parsed.error.message });
    return;
  }
  const { apiKey, apiSecret, exchange } = parsed.data;
  if (!isSupportedExchange(exchange)) {
    res.status(400).json({
      error: "Unsupported exchange",
      message: `Exchange "${exchange}" is not supported. Allowed: delta_exchange, binance_futures.`,
    });
    return;
  }
  const labelRaw = (req.body as { label?: unknown }).label;
  const label = typeof labelRaw === "string" && labelRaw.trim() !== "" ? labelRaw.trim().slice(0, 50) : null;

  // Per-account quantity is optional on create — if omitted, the column
  // stays NULL and the webhook falls back to the user-level default.
  const qtyParse = parseTradeQuantity((req.body as { tradeQuantity?: unknown }).tradeQuantity);
  if (qtyParse.error) {
    res.status(400).json({ error: "Invalid trade quantity", message: qtyParse.error });
    return;
  }

  const maskedNew = maskApiKey(apiKey);

  try {
    const saved = await db.transaction(async (tx) => {
      // Lock the user row for the duration of this transaction so concurrent
      // /api-keys/add calls for the same user are serialized. This makes the
      // count-then-insert race-free without needing app-level locking.
      await tx.execute(sql`SELECT 1 FROM ${usersTable} WHERE id = ${userId} FOR UPDATE`);

      const existing = await tx
        .select({ id: apiKeysTable.id, maskedApiKey: apiKeysTable.maskedApiKey })
        .from(apiKeysTable)
        .where(eq(apiKeysTable.userId, userId));

      if (existing.length >= MAX_API_KEYS_PER_USER) {
        throw Object.assign(new Error("limit"), { __status: 409, __limit: true });
      }

      // Reject obvious duplicates so the same credential pair isn't connected
      // twice (which would double-fire orders against the same exchange account).
      if (existing.some((k) => k.maskedApiKey === maskedNew)) {
        throw Object.assign(new Error("duplicate"), { __status: 409, __duplicate: true });
      }

      const [row] = await tx
        .insert(apiKeysTable)
        .values({
          userId,
          label,
          encryptedApiKey: encrypt(apiKey),
          encryptedApiSecret: encrypt(apiSecret),
          maskedApiKey: maskedNew,
          exchange: exchange || "delta_exchange",
          tradeQuantity: qtyParse.value,
        })
        .returning();
      return { row, used: existing.length + 1 };
    });

    // Security-alert email (fire-and-forget): notify the account owner
    // every time a new exchange API key is connected. If their account
    // was compromised, this is the first signal they'll see.
    void (async () => {
      try {
        const [u] = await db.select({ email: usersTable.email, name: usersTable.name })
          .from(usersTable).where(eq(usersTable.id, userId)).limit(1);
        if (u?.email) {
          const { sendApiKeyAddedEmail } = await import("../lib/emailService");
          await sendApiKeyAddedEmail(u.email, u.name, exchange, maskedNew);
        }
      } catch (err) {
        // Never fail the request on a security-alert email failure.
      }
    })();

    res.status(201).json({ key: toDto(saved.row), used: saved.used, limit: MAX_API_KEYS_PER_USER });
  } catch (err) {
    const e = err as { __status?: number; __limit?: boolean; __duplicate?: boolean };
    if (e.__limit) {
      res.status(409).json({
        error: "Limit reached",
        message: `You can connect up to ${MAX_API_KEYS_PER_USER} exchange accounts. Delete one before adding another.`,
        limit: MAX_API_KEYS_PER_USER,
      });
      return;
    }
    if (e.__duplicate) {
      res.status(409).json({
        error: "Duplicate api key",
        message: "This API key is already connected. Delete the existing entry first if you want to re-add it.",
      });
      return;
    }
    throw err;
  }
});

/**
 * Update editable fields on a connected exchange account. Right now only
 * `tradeQuantity` and `label` are mutable — the API key/secret are immutable
 * (delete + re-add to rotate). Quantity may be set to null/empty to clear
 * the per-account override and fall back to the user-level default.
 */
router.patch("/api-keys/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ error: "Invalid api key id" });
    return;
  }

  const body = (req.body ?? {}) as { tradeQuantity?: unknown; label?: unknown };
  const updates: Partial<typeof apiKeysTable.$inferInsert> = {};

  if ("tradeQuantity" in body) {
    const qtyParse = parseTradeQuantity(body.tradeQuantity);
    if (qtyParse.error) {
      res.status(400).json({ error: "Invalid trade quantity", message: qtyParse.error });
      return;
    }
    updates.tradeQuantity = qtyParse.value;
  }
  if ("label" in body) {
    const labelRaw = body.label;
    updates.label = typeof labelRaw === "string" && labelRaw.trim() !== "" ? labelRaw.trim().slice(0, 50) : null;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No editable fields supplied" });
    return;
  }

  const [updated] = await db
    .update(apiKeysTable)
    .set(updates)
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "API key not found" });
    return;
  }

  res.json({ key: toDto(updated) });
});

/** Delete a specific connected exchange account (must belong to caller). */
router.delete("/api-keys/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ error: "Invalid api key id" });
    return;
  }

  const result = await db
    .delete(apiKeysTable)
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId)))
    .returning({ id: apiKeysTable.id });

  if (result.length === 0) {
    res.status(404).json({ error: "API key not found" });
    return;
  }

  res.json({ deleted: id });
});

/** Verify one specific connected exchange account against the live exchange. */
router.post("/api-keys/:id/verify", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ valid: false, message: "Invalid api key id" });
    return;
  }

  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId)))
    .limit(1);

  if (!apiKey) {
    res.status(404).json({ valid: false, message: "API key not found", balance: null });
    return;
  }

  const decryptedKey = decrypt(apiKey.encryptedApiKey);
  const decryptedSecret = decrypt(apiKey.encryptedApiSecret);
  const result = await verifyExchangeKey(apiKey.exchange, decryptedKey, decryptedSecret);

  res.json({ valid: result.success, message: result.message, balance: result.balance || null });
});

/**
 * Toggle the per-account kill switch. When `isPaused` is true, the webhook
 * fan-out skips this account entirely until the user un-pauses it.
 *
 * Request body: { isPaused: boolean }
 */
router.patch("/api-keys/:id/pause", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id <= 0) { res.status(400).json({ error: "Invalid api key id" }); return; }
  const isPaused = !!(req.body as { isPaused?: unknown })?.isPaused;
  const [updated] = await db.update(apiKeysTable)
    .set({ isPaused })
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId)))
    .returning();
  if (!updated) { res.status(404).json({ error: "API key not found" }); return; }
  res.json({ key: toDto(updated) });
});

/**
 * Set the per-account daily-loss limit. Once today's realised P&L on this
 * account dips at or below `-maxDailyLoss`, the webhook fan-out skips this
 * account until the next UTC day.
 *
 * Request body: { maxDailyLoss: number | null }
 *   - positive number to set a limit (in account currency, USD-equivalent)
 *   - null or omitted to clear the limit
 */
router.patch("/api-keys/:id/risk-limits", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id <= 0) { res.status(400).json({ error: "Invalid api key id" }); return; }
  const raw = (req.body as { maxDailyLoss?: unknown })?.maxDailyLoss;
  let value: string | null = null;
  if (raw !== null && raw !== undefined && raw !== "") {
    const n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n) || n <= 0) {
      res.status(400).json({ error: "Invalid maxDailyLoss", message: "Must be a positive number, or null to clear" });
      return;
    }
    if (n > 1e9) {
      res.status(400).json({ error: "Invalid maxDailyLoss", message: "Limit is unreasonably large" });
      return;
    }
    value = n.toString();
  }
  const [updated] = await db.update(apiKeysTable)
    .set({ maxDailyLoss: value })
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId)))
    .returning();
  if (!updated) { res.status(404).json({ error: "API key not found" }); return; }
  res.json({ key: toDto(updated) });
});

router.get("/server-ip", requireAuth, async (_req, res): Promise<void> => {
  const results: { ipv4?: string; ipv6?: string } = {};

  await Promise.allSettled([
    fetch("https://api4.ipify.org?format=json")
      .then(r => r.json())
      .then((d: { ip?: string }) => { if (d.ip) results.ipv4 = d.ip; }),
    fetch("https://api6.ipify.org?format=json")
      .then(r => r.json())
      .then((d: { ip?: string }) => { if (d.ip) results.ipv6 = d.ip; }),
  ]);

  res.json(results);
});

export default router;
