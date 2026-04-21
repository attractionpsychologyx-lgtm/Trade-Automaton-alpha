import { createHmac } from "crypto";
import { logger } from "./logger";

/**
 * Binance USD-M Futures adapter.
 *
 * Auth scheme is different from Delta: every signed request appends a
 * `timestamp` query param plus an HMAC-SHA256 `signature` of the entire
 * query string, sent with an `X-MBX-APIKEY` header.
 *
 * Quantity semantics: `quantity` is the BASE ASSET amount (e.g. 0.01 BTC),
 * not a contract count. Each symbol has a `LOT_SIZE` filter from
 * `/fapi/v1/exchangeInfo` defining minQty / maxQty / stepSize. We round
 * down to the nearest step before sending to avoid silent rejections.
 */

const BINANCE_FAPI_URL = "https://fapi.binance.com";

export interface BinanceOrderResult {
  success: boolean;
  orderId?: string;
  message: string;
  rawResponse?: string;
  fillPrice?: number | null;
  requestedPrice?: number | null;
}

export interface BinanceVerifyResult {
  success: boolean;
  balance?: string;
  message: string;
}

export interface BinanceBalanceSnapshot {
  success: boolean;
  usd: number | null;
  inr: number | null;
  display: string | null;
  message: string;
}

interface PlaceOrderOpts {
  limitPrice?: number;
  clientOrderId?: string;
  reduceOnly?: boolean;
}

function sign(secret: string, queryString: string): string {
  return createHmac("sha256", secret).update(queryString).digest("hex");
}

function buildQuery(params: Record<string, string | number | boolean>): string {
  return Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
}

// ─── exchangeInfo cache ─────────────────────────────────────────────────────
// Public endpoint, no auth, returns LOT_SIZE filters for every symbol. Cached
// for 1 hour per process — Binance doesn't change these often and a stale
// cache just means we might use slightly outdated stepSize values.
interface SymbolFilter {
  symbol: string;
  minQty: number;
  maxQty: number;
  stepSize: number;
  /** Number of decimal places allowed on quantity (derived from stepSize). */
  quantityPrecision: number;
}
let symbolFilterCache: Map<string, SymbolFilter> | null = null;
let symbolFilterCachedAt = 0;
const SYMBOL_CACHE_TTL_MS = 60 * 60 * 1000;

async function getSymbolFilters(): Promise<Map<string, SymbolFilter>> {
  if (symbolFilterCache && Date.now() - symbolFilterCachedAt < SYMBOL_CACHE_TTL_MS) {
    return symbolFilterCache;
  }
  try {
    const res = await fetch(`${BINANCE_FAPI_URL}/fapi/v1/exchangeInfo`);
    const data = await res.json() as {
      symbols: Array<{
        symbol: string;
        quantityPrecision?: number;
        filters: Array<{ filterType: string; minQty?: string; maxQty?: string; stepSize?: string }>;
      }>;
    };
    const map = new Map<string, SymbolFilter>();
    for (const s of data.symbols ?? []) {
      const lot = s.filters.find((f) => f.filterType === "LOT_SIZE");
      if (!lot) continue;
      const stepSize = parseFloat(lot.stepSize ?? "0");
      map.set(s.symbol, {
        symbol: s.symbol,
        minQty: parseFloat(lot.minQty ?? "0"),
        maxQty: parseFloat(lot.maxQty ?? "0"),
        stepSize,
        quantityPrecision: typeof s.quantityPrecision === "number"
          ? s.quantityPrecision
          : decimalsFromStep(stepSize),
      });
    }
    symbolFilterCache = map;
    symbolFilterCachedAt = Date.now();
    return map;
  } catch (err) {
    logger.warn({ err }, "Failed to fetch Binance exchangeInfo — using empty filter cache");
    return symbolFilterCache ?? new Map();
  }
}

function decimalsFromStep(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const s = step.toString();
  if (s.includes("e-")) return parseInt(s.split("e-")[1], 10);
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

/**
 * Round quantity DOWN to the nearest valid step for the given symbol, and
 * verify it meets the minQty floor. Returning null means the requested
 * quantity is below minQty — caller should reject the trade with a clear
 * message rather than silently sending an order Binance will reject.
 */
export async function normaliseBinanceQuantity(
  symbol: string,
  quantity: number,
): Promise<{ quantity: number; precision: number } | { error: string }> {
  const filters = await getSymbolFilters();
  const f = filters.get(symbol.toUpperCase());
  if (!f) {
    // Unknown symbol — fall back to no rounding and let Binance reject if
    // the symbol genuinely doesn't exist. Common during exchangeInfo cache miss.
    return { quantity, precision: 8 };
  }
  if (f.stepSize > 0) {
    const stepped = Math.floor(quantity / f.stepSize) * f.stepSize;
    // Floating-point cleanup — Math.floor on doubles can give 0.012999...
    const precision = f.quantityPrecision;
    const rounded = Number(stepped.toFixed(precision));
    if (rounded < f.minQty) {
      return {
        error: `Quantity ${quantity} ${symbol} is below Binance minimum ${f.minQty} (step ${f.stepSize}). Increase your trade quantity in Settings.`,
      };
    }
    return { quantity: rounded, precision };
  }
  return { quantity, precision: f.quantityPrecision };
}

/**
 * Lightweight, public way to surface symbol filter info to the UI so the
 * user sees "min 0.001, step 0.001" next to their quantity input.
 */
export async function getBinanceSymbolHint(symbol: string): Promise<{
  symbol: string;
  minQty: number;
  stepSize: number;
} | null> {
  const filters = await getSymbolFilters();
  const f = filters.get(symbol.toUpperCase());
  if (!f) return null;
  return { symbol: f.symbol, minQty: f.minQty, stepSize: f.stepSize };
}

// ─── Verify / Balance ───────────────────────────────────────────────────────

async function signedFetch(
  apiKey: string,
  apiSecret: string,
  method: "GET" | "POST" | "DELETE",
  path: string,
  params: Record<string, string | number | boolean> = {},
): Promise<{ status: number; data: unknown }> {
  const timestamp = Date.now();
  const fullParams = { ...params, timestamp, recvWindow: 5000 };
  const query = buildQuery(fullParams);
  const signature = sign(apiSecret, query);
  const url = `${BINANCE_FAPI_URL}${path}?${query}&signature=${signature}`;
  const res = await fetch(url, {
    method,
    headers: { "X-MBX-APIKEY": apiKey, "Content-Type": "application/x-www-form-urlencoded" },
  });
  let data: unknown;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

function extractBinanceError(status: number, data: unknown): string {
  if (data && typeof data === "object") {
    const d = data as { code?: number; msg?: string };
    if (d.msg) return d.code ? `${d.code}: ${d.msg}` : d.msg;
  }
  return `Binance returned HTTP ${status}`;
}

export async function verifyBinanceApiKey(apiKey: string, apiSecret: string): Promise<BinanceVerifyResult> {
  try {
    const { status, data } = await signedFetch(apiKey, apiSecret, "GET", "/fapi/v2/balance");
    if (status === 200 && Array.isArray(data)) {
      const balances = data as Array<{ asset: string; balance: string; availableBalance?: string }>;
      const usdt = balances.find((b) => b.asset === "USDT");
      const usdtAvail = parseFloat(usdt?.availableBalance ?? usdt?.balance ?? "0");
      return {
        success: true,
        balance: `$${usdtAvail.toFixed(2)} USDT`,
        message: "API keys are valid and connected to Binance USD-M Futures",
      };
    }
    return { success: false, message: extractBinanceError(status, data) };
  } catch (err) {
    logger.error({ err }, "Binance API verification failed");
    return {
      success: false,
      message: `Network error: ${err instanceof Error ? err.message : "Could not reach Binance"}`,
    };
  }
}

export async function getBinanceBalance(apiKey: string, apiSecret: string): Promise<BinanceBalanceSnapshot> {
  try {
    const { status, data } = await signedFetch(apiKey, apiSecret, "GET", "/fapi/v2/balance");
    if (status === 200 && Array.isArray(data)) {
      const balances = data as Array<{ asset: string; balance: string; availableBalance?: string }>;
      const usdt = balances.find((b) => b.asset === "USDT");
      const usd = parseFloat(usdt?.availableBalance ?? usdt?.balance ?? "0");
      return {
        success: true,
        usd: Number.isFinite(usd) ? usd : 0,
        inr: null,
        display: `$${usd.toFixed(2)}`,
        message: "ok",
      };
    }
    return { success: false, usd: null, inr: null, display: null, message: extractBinanceError(status, data) };
  } catch (err) {
    return {
      success: false, usd: null, inr: null, display: null,
      message: err instanceof Error ? err.message : "Network error",
    };
  }
}

// ─── Order placement ────────────────────────────────────────────────────────

export async function placeBinanceOrder(
  apiKey: string,
  apiSecret: string,
  symbol: string,
  action: "buy" | "sell",
  quantity: number,
  opts: PlaceOrderOpts = {},
): Promise<BinanceOrderResult> {
  try {
    const upperSymbol = symbol.toUpperCase();
    const norm = await normaliseBinanceQuantity(upperSymbol, quantity);
    if ("error" in norm) {
      return { success: false, message: norm.error };
    }
    const isLimit = typeof opts.limitPrice === "number" && opts.limitPrice > 0;

    const params: Record<string, string | number | boolean> = {
      symbol: upperSymbol,
      side: action === "buy" ? "BUY" : "SELL",
      type: isLimit ? "LIMIT" : "MARKET",
      quantity: norm.quantity.toFixed(norm.precision),
    };
    if (isLimit) {
      params.price = opts.limitPrice!.toString();
      params.timeInForce = "GTC";
    }
    if (opts.clientOrderId) {
      // Binance requires newClientOrderId to match ^[\.A-Z\:/a-z0-9_-]{1,36}$
      params.newClientOrderId = opts.clientOrderId.slice(0, 36);
    }
    if (opts.reduceOnly) {
      params.reduceOnly = true;
    }

    const { status, data } = await signedFetch(apiKey, apiSecret, "POST", "/fapi/v1/order", params);
    logger.info(
      { status, symbol: upperSymbol, action, quantity: norm.quantity, response: data },
      "Binance order response",
    );

    if (status === 200 && data && typeof data === "object") {
      const r = data as {
        orderId?: number | string;
        avgPrice?: string;
        price?: string;
      };
      const fillPrice = r.avgPrice ? parseFloat(r.avgPrice) : NaN;
      return {
        success: true,
        orderId: r.orderId?.toString(),
        message: `Order placed: ${action.toUpperCase()} ${norm.quantity} ${upperSymbol}`,
        rawResponse: JSON.stringify(data),
        fillPrice: Number.isFinite(fillPrice) && fillPrice > 0 ? fillPrice : null,
        requestedPrice: opts.limitPrice ?? null,
      };
    }

    // Binance error -2022 = ReduceOnly Order is rejected (no position to reduce).
    // Treat as soft success for exit signals so we don't spam the user with
    // failures when they were already flat.
    if (data && typeof data === "object") {
      const d = data as { code?: number; msg?: string };
      if (d.code === -2022 && opts.reduceOnly) {
        // -2022 means "ReduceOnly Order is rejected" — Binance returns this
        // both when the user is genuinely flat AND when our requested side
        // would not reduce the current position (state drift / wrong side
        // inferred). Either way the desired outcome (no opposite-side
        // position) is preserved, so we report success — but log a warning
        // so an operator can investigate if this fires repeatedly for the
        // same user/symbol.
        logger.warn(
          { symbol: upperSymbol, action, msg: d.msg },
          "Binance -2022: reduceOnly rejected (already flat or wrong side)",
        );
        return {
          success: true,
          message: "Already flat or position not on the requested side (reduce-only rejected)",
          rawResponse: JSON.stringify(data),
        };
      }
      // -2010 = duplicate clientOrderId → treat as idempotent success
      if (d.code === -2010 && d.msg && d.msg.includes("Duplicate")) {
        return {
          success: true,
          message: "Order already placed (idempotent retry suppressed)",
          rawResponse: JSON.stringify(data),
        };
      }
    }

    return { success: false, message: extractBinanceError(status, data), rawResponse: JSON.stringify(data) };
  } catch (err) {
    logger.error({ err, symbol, action }, "Binance order placement failed");
    return {
      success: false,
      message: `Trade execution failed: ${err instanceof Error ? err.message : "Unknown error"}`,
    };
  }
}
