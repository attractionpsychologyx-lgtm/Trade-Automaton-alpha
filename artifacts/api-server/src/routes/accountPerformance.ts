import { Router, type IRouter } from "express";
import { db, apiKeysTable, tradesTable, usersTable } from "@workspace/db";
import { and, eq, desc, sql } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { decrypt } from "../lib/crypto";
import { getExchangeBalance } from "../lib/exchanges";
import { logger } from "../lib/logger";

const router: IRouter = Router();

interface MonthlyBucket {
  month: string;
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
}

interface EquityPoint {
  date: string;
  cumulative: number;
}

interface AccountPerformanceResponse {
  account: {
    id: number;
    label: string | null;
    exchange: string;
    maskedApiKey: string;
    createdAt: string;
  };
  balance: {
    available: boolean;
    usd: number | null;
    inr: number | null;
    display: string | null;
    message: string;
  };
  lifetime: {
    totalTrades: number;
    closedTrades: number;
    openTrades: number;
    wins: number;
    losses: number;
    breakEven: number;
    winRate: number;
    totalPnl: number;
    averagePnl: number | null;
    bestTrade: number | null;
    worstTrade: number | null;
  };
  monthly: MonthlyBucket[];
  equityCurve: EquityPoint[];
}

function emptyMonths(count: number): MonthlyBucket[] {
  const out: MonthlyBucket[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    out.push({ month: key, pnl: 0, trades: 0, wins: 0, losses: 0 });
  }
  return out;
}

async function buildAccountPerformance(apiKeyId: number, monthsToShow = 12): Promise<AccountPerformanceResponse | null> {
  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.id, apiKeyId))
    .limit(1);

  if (!apiKey) return null;

  const trades = await db
    .select({
      id: tradesTable.id,
      pnl: tradesTable.pnl,
      status: tradesTable.status,
      entryAt: tradesTable.entryAt,
      exitAt: tradesTable.exitAt,
    })
    .from(tradesTable)
    .where(eq(tradesTable.apiKeyId, apiKeyId))
    .orderBy(tradesTable.exitAt, tradesTable.entryAt);

  let wins = 0, losses = 0, breakEven = 0;
  let totalPnl = 0;
  let bestTrade: number | null = null;
  let worstTrade: number | null = null;
  let openTrades = 0;
  let closedTrades = 0;
  const equityCurve: EquityPoint[] = [];
  const monthly = emptyMonths(monthsToShow);
  const monthIndex = new Map(monthly.map((m, i) => [m.month, i]));

  let cumulative = 0;
  for (const t of trades) {
    if (t.status === "open" || !t.exitAt) {
      openTrades++;
      continue;
    }
    closedTrades++;
    const pnl = t.pnl != null ? Number.parseFloat(String(t.pnl)) : 0;
    if (!Number.isFinite(pnl)) continue;
    totalPnl += pnl;
    cumulative += pnl;
    if (pnl > 0) wins++;
    else if (pnl < 0) losses++;
    else breakEven++;
    if (bestTrade == null || pnl > bestTrade) bestTrade = pnl;
    if (worstTrade == null || pnl < worstTrade) worstTrade = pnl;

    const ts = new Date(t.exitAt);
    equityCurve.push({ date: ts.toISOString(), cumulative });

    const key = `${ts.getUTCFullYear()}-${String(ts.getUTCMonth() + 1).padStart(2, "0")}`;
    const idx = monthIndex.get(key);
    if (idx !== undefined) {
      monthly[idx].pnl += pnl;
      monthly[idx].trades += 1;
      if (pnl > 0) monthly[idx].wins += 1;
      else if (pnl < 0) monthly[idx].losses += 1;
    }
  }

  let balance: AccountPerformanceResponse["balance"] = {
    available: false, usd: null, inr: null, display: null,
    message: "Balance fetch only supported for Delta Exchange",
  };
  if (apiKey.exchange === "delta_exchange") {
    try {
      const k = decrypt(apiKey.encryptedApiKey);
      const s = decrypt(apiKey.encryptedApiSecret);
      const snap = await Promise.race([
        getExchangeBalance(apiKey.exchange, k, s),
        new Promise<{ success: false; usd: null; inr: null; display: null; message: string }>((resolve) =>
          setTimeout(() => resolve({ success: false, usd: null, inr: null, display: null, message: "Balance request timed out" }), 8000)
        ),
      ]);
      balance = {
        available: snap.success,
        usd: snap.usd,
        inr: snap.inr,
        display: snap.display,
        message: snap.success ? "ok" : snap.message,
      };
    } catch (err) {
      logger.warn({ err, apiKeyId }, "Failed to fetch live balance");
      balance.message = "Could not decrypt or contact exchange";
    }
  }

  return {
    account: {
      id: apiKey.id,
      label: apiKey.label,
      exchange: apiKey.exchange,
      maskedApiKey: apiKey.maskedApiKey,
      createdAt: apiKey.createdAt.toISOString(),
    },
    balance,
    lifetime: {
      totalTrades: trades.length,
      closedTrades,
      openTrades,
      wins,
      losses,
      breakEven,
      winRate: closedTrades > 0 ? (wins / closedTrades) * 100 : 0,
      totalPnl,
      averagePnl: closedTrades > 0 ? totalPnl / closedTrades : null,
      bestTrade,
      worstTrade,
    },
    monthly,
    equityCurve,
  };
}

router.get("/accounts/:id/performance", requireAuth, async (req, res): Promise<void> => {
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ message: "Invalid account id" });
    return;
  }

  const userId = req.session.userId!;
  const [me] = await db.select({ isAdmin: usersTable.isAdmin }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const isAdmin = !!me?.isAdmin;

  const [apiKey] = await db
    .select({ id: apiKeysTable.id, userId: apiKeysTable.userId })
    .from(apiKeysTable)
    .where(eq(apiKeysTable.id, id))
    .limit(1);
  if (!apiKey) {
    res.status(404).json({ message: "Account not found" });
    return;
  }
  if (apiKey.userId !== userId && !isAdmin) {
    res.status(403).json({ message: "Forbidden" });
    return;
  }

  const data = await buildAccountPerformance(id, 12);
  if (!data) {
    res.status(404).json({ message: "Account not found" });
    return;
  }
  res.json(data);
});

interface AdminUserAccountsRow {
  id: number;
  label: string | null;
  exchange: string;
  maskedApiKey: string;
  createdAt: string;
  balance: { available: boolean; usd: number | null; display: string | null; message: string };
  lifetime: { totalTrades: number; closedTrades: number; wins: number; losses: number; totalPnl: number; winRate: number };
  monthly: MonthlyBucket[];
}

async function buildAccountsForUser(userId: number, months: number): Promise<AdminUserAccountsRow[]> {
  const keys = await db
    .select()
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId))
    .orderBy(desc(apiKeysTable.createdAt));

  return Promise.all(keys.map(async (k) => {
    const trades = await db
      .select({ pnl: tradesTable.pnl, status: tradesTable.status, exitAt: tradesTable.exitAt })
      .from(tradesTable)
      .where(eq(tradesTable.apiKeyId, k.id));

    let wins = 0, losses = 0, totalPnl = 0, closedTrades = 0;
    const monthly = emptyMonths(months);
    const idxMap = new Map(monthly.map((m, i) => [m.month, i]));

    for (const t of trades) {
      if (t.status === "open" || !t.exitAt) continue;
      closedTrades++;
      const pnl = t.pnl != null ? Number.parseFloat(String(t.pnl)) : 0;
      if (!Number.isFinite(pnl)) continue;
      totalPnl += pnl;
      if (pnl > 0) wins++; else if (pnl < 0) losses++;
      const ts = new Date(t.exitAt);
      const key = `${ts.getUTCFullYear()}-${String(ts.getUTCMonth() + 1).padStart(2, "0")}`;
      const i = idxMap.get(key);
      if (i !== undefined) {
        monthly[i].pnl += pnl;
        monthly[i].trades += 1;
        if (pnl > 0) monthly[i].wins += 1; else if (pnl < 0) monthly[i].losses += 1;
      }
    }

    let balance: AdminUserAccountsRow["balance"] = {
      available: false, usd: null, display: null,
      message: "Balance unsupported",
    };
    if (k.exchange === "delta_exchange") {
      try {
        const decKey = decrypt(k.encryptedApiKey);
        const decSecret = decrypt(k.encryptedApiSecret);
        const snap = await Promise.race([
          getExchangeBalance(k.exchange, decKey, decSecret),
          new Promise<{ success: false; usd: null; display: null; message: string }>((resolve) =>
            setTimeout(() => resolve({ success: false, usd: null, display: null, message: "Timed out" }), 5000)
          ),
        ]);
        balance = {
          available: snap.success,
          usd: snap.success ? snap.usd : null,
          display: snap.success ? snap.display : null,
          message: snap.success ? "ok" : snap.message,
        };
      } catch (err) {
        balance.message = err instanceof Error ? err.message : "Failed";
      }
    }

    return {
      id: k.id,
      label: k.label,
      exchange: k.exchange,
      maskedApiKey: k.maskedApiKey,
      createdAt: k.createdAt.toISOString(),
      balance,
      lifetime: {
        totalTrades: trades.length,
        closedTrades,
        wins,
        losses,
        totalPnl,
        winRate: closedTrades > 0 ? (wins / closedTrades) * 100 : 0,
      },
      monthly,
    };
  }));
}

router.get("/admin/users/:userId/accounts", requireAdmin, async (req, res): Promise<void> => {
  const userId = Number.parseInt(String(req.params.userId), 10);
  if (!Number.isFinite(userId) || userId <= 0) {
    res.status(400).json({ message: "Invalid user id" });
    return;
  }
  const accounts = await buildAccountsForUser(userId, 6);
  void sql;
  res.json({ userId, accounts });
});

router.get("/my/accounts/performance", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const accounts = await buildAccountsForUser(userId, 6);
  res.json({ userId, accounts });
});

/**
 * Lightweight per-account P&L summary for the dashboard hero strip.
 * Returns today / 7d / 30d / lifetime realised P&L per connected account
 * — no per-trade rows, no balance polling, just SUM(pnl) windowed by exit time.
 *
 * Designed to be cheap so the dashboard can hit it on every page load.
 */
router.get("/my/accounts/pnl-summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const accounts = await db
    .select({
      id: apiKeysTable.id,
      label: apiKeysTable.label,
      exchange: apiKeysTable.exchange,
      maskedApiKey: apiKeysTable.maskedApiKey,
      isPaused: apiKeysTable.isPaused,
      maxDailyLoss: apiKeysTable.maxDailyLoss,
    })
    .from(apiKeysTable)
    .where(eq(apiKeysTable.userId, userId))
    .orderBy(apiKeysTable.createdAt);

  if (accounts.length === 0) {
    res.json({ accounts: [], totals: { today: 0, week: 0, month: 0, lifetime: 0 } });
    return;
  }

  const startOfDayUtc = new Date(); startOfDayUtc.setUTCHours(0, 0, 0, 0);
  const startOf7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const startOf30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // Pull all closed-trade rows for this user once and bucket in JS.
  // Cheap up to thousands of rows; trades are heavily indexed by user.
  const closedTrades = await db
    .select({
      apiKeyId: tradesTable.apiKeyId,
      pnl: tradesTable.pnl,
      exitAt: tradesTable.exitAt,
    })
    .from(tradesTable)
    .where(and(eq(tradesTable.userId, userId), eq(tradesTable.status, "closed")));

  type Bucket = { today: number; week: number; month: number; lifetime: number; closedTrades: number };
  const buckets = new Map<number, Bucket>();
  for (const a of accounts) buckets.set(a.id, { today: 0, week: 0, month: 0, lifetime: 0, closedTrades: 0 });

  let totToday = 0, totWeek = 0, totMonth = 0, totLifetime = 0;

  for (const t of closedTrades) {
    if (t.apiKeyId == null) continue;
    const b = buckets.get(t.apiKeyId);
    if (!b) continue;
    const pnl = parseFloat(t.pnl ?? "0") || 0;
    b.lifetime += pnl;
    b.closedTrades += 1;
    totLifetime += pnl;
    if (t.exitAt && t.exitAt >= startOf30d) { b.month += pnl; totMonth += pnl; }
    if (t.exitAt && t.exitAt >= startOf7d)  { b.week  += pnl; totWeek  += pnl; }
    if (t.exitAt && t.exitAt >= startOfDayUtc) { b.today += pnl; totToday += pnl; }
  }

  // Today's loss for kill-switch banner: each account knows whether it's
  // currently locked out by its own maxDailyLoss limit.
  res.json({
    accounts: accounts.map((a) => {
      const b = buckets.get(a.id) ?? { today: 0, week: 0, month: 0, lifetime: 0, closedTrades: 0 };
      const limit = a.maxDailyLoss != null ? parseFloat(a.maxDailyLoss) : null;
      const lockedByLoss = limit != null && Number.isFinite(limit) && limit > 0 && b.today <= -limit;
      return {
        id: a.id,
        label: a.label,
        exchange: a.exchange,
        maskedApiKey: a.maskedApiKey,
        isPaused: a.isPaused,
        maxDailyLoss: limit,
        lockedByLoss,
        today: round2(b.today),
        week: round2(b.week),
        month: round2(b.month),
        lifetime: round2(b.lifetime),
        closedTrades: b.closedTrades,
      };
    }),
    totals: {
      today: round2(totToday),
      week: round2(totWeek),
      month: round2(totMonth),
      lifetime: round2(totLifetime),
    },
  });
});

function round2(n: number): number { return Math.round(n * 100) / 100; }

export default router;
