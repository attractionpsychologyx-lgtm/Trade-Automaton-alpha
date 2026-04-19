import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, apiKeysTable } from "@workspace/db";
import { SaveApiKeyBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { encrypt, decrypt, maskApiKey } from "../lib/crypto";
import { verifyDeltaApiKey } from "../lib/deltaExchange";

const router: IRouter = Router();

router.get("/api-keys", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId));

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
    .where(eq(apiKeysTable.userId, userId));

  let savedKey;
  if (existing) {
    [savedKey] = await db
      .update(apiKeysTable)
      .set({
        encryptedApiKey,
        encryptedApiSecret,
        maskedApiKey: masked,
        exchange: exchange || "delta_exchange",
      })
      .where(eq(apiKeysTable.userId, userId))
      .returning();
  } else {
    [savedKey] = await db
      .insert(apiKeysTable)
      .values({
        userId,
        encryptedApiKey,
        encryptedApiSecret,
        maskedApiKey: masked,
        exchange: exchange || "delta_exchange",
      })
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
  const userId = req.session.userId!;

  await db.delete(apiKeysTable).where(eq(apiKeysTable.userId, userId));

  res.json({ message: "API keys deleted successfully" });
});

router.post("/api-keys/verify", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId));

  if (!apiKey) {
    res.status(400).json({ valid: false, message: "No API keys configured. Please add your API keys first.", balance: null });
    return;
  }

  const decryptedKey = decrypt(apiKey.encryptedApiKey);
  const decryptedSecret = decrypt(apiKey.encryptedApiSecret);

  const result = await verifyDeltaApiKey(decryptedKey, decryptedSecret);

  res.json({
    valid: result.success,
    message: result.message,
    balance: result.balance || null,
  });
});

router.get("/server-ip", requireAuth, async (_req, res): Promise<void> => {
  // Static overrides take priority — set these env vars after each deployment
  const staticV4 = process.env["SERVER_IPV4"];
  const staticV6 = process.env["SERVER_IPV6"];

  if (staticV4 || staticV6) {
    res.json({ ipv4: staticV4 || undefined, ipv6: staticV6 || undefined, static: true });
    return;
  }

  const results: { ipv4?: string; ipv6?: string; static?: boolean } = {};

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
