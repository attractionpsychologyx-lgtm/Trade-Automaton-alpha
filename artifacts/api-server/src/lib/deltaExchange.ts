import { createHmac } from "crypto";
import { logger } from "./logger";

const DELTA_GLOBAL_URL = "https://api.delta.exchange";
const DELTA_INDIA_URL = "https://api.india.delta.exchange";

/**
 * Per-process cache: which Delta region (India vs Global) a given API key
 * actually authenticates against. Populated on first successful verify /
 * balance / order call so subsequent orders skip the wrong-region round-trip.
 *
 * Keyed by `apiKey` (the public key string itself) — safe to share across
 * users since it never leaves this process.
 */
const regionCache = new Map<string, string>();

interface DeltaOrderResult {
  success: boolean;
  orderId?: string;
  message: string;
  rawResponse?: string;
  /** Average fill price reported by Delta (null when not yet filled or unknown). */
  fillPrice?: number | null;
  /** Mark / limit price actually sent on the order body. */
  requestedPrice?: number | null;
}

interface DeltaBalanceResult {
  success: boolean;
  balance?: string;
  message: string;
}

function generateSignature(secret: string, method: string, timestamp: number, path: string, body: string): string {
  const message = method + timestamp + path + body;
  return createHmac("sha256", secret).update(message).digest("hex");
}

/** Errors that mean "stop, this won't ever work" — don't retry the other region. */
function isHardAuthError(code: unknown): boolean {
  if (typeof code !== "string") return false;
  return code === "invalid_api_key"
    || code === "ip_not_whitelisted_for_api_key"
    || code === "api_key_expired"
    || code === "Signature Mismatch"
    || code === "signature_mismatch";
}

async function tryVerify(baseUrl: string, apiKey: string, apiSecret: string): Promise<DeltaBalanceResult & { tried: string }> {
  const timestamp = Math.floor(Date.now() / 1000);
  const path = "/v2/wallet/balances";
  const signature = generateSignature(apiSecret, "GET", timestamp, path, "");

  const response = await fetch(baseUrl + path, {
    method: "GET",
    headers: {
      "api-key": apiKey,
      "timestamp": timestamp.toString(),
      "signature": signature,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json() as Record<string, unknown>;
  logger.info({ baseUrl, status: response.status, data }, "Delta Exchange verify response");

  if (response.ok && data.result) {
    regionCache.set(apiKey, baseUrl);
    const balances = data.result as Array<{
      asset_symbol?: string;
      available_balance?: string;
      available_balance_inr?: string;
      currency?: string | { symbol?: string };
    }>;

    const usdEntry = balances.find(b => {
      const sym = b.asset_symbol
        ?? (typeof b.currency === "string" ? b.currency : b.currency?.symbol);
      return sym === "USD" || sym === "USDT";
    });

    if (usdEntry) {
      const usd = parseFloat(usdEntry.available_balance ?? "0");
      const inr = parseFloat(usdEntry.available_balance_inr ?? "0");
      const balanceStr = inr > 0
        ? `$${usd.toFixed(2)} (₹${inr.toFixed(2)})`
        : `$${usd.toFixed(2)} USD`;
      return {
        tried: baseUrl,
        success: true,
        balance: balanceStr,
        message: "API keys are valid and connected to Delta Exchange",
      };
    }

    return {
      tried: baseUrl,
      success: true,
      balance: "Connected",
      message: "API keys are valid and connected to Delta Exchange",
    };
  }

  const errorMsg = (data.error as Record<string, unknown>)?.code as string
    || data.message as string
    || JSON.stringify(data);

  return {
    tried: baseUrl,
    success: false,
    message: errorMsg || "Invalid API keys or connection failed",
  };
}

export interface DeltaBalanceSnapshot {
  success: boolean;
  usd: number | null;
  inr: number | null;
  display: string | null;
  message: string;
}

async function tryFetchBalance(baseUrl: string, apiKey: string, apiSecret: string): Promise<DeltaBalanceSnapshot> {
  const timestamp = Math.floor(Date.now() / 1000);
  const path = "/v2/wallet/balances";
  const signature = generateSignature(apiSecret, "GET", timestamp, path, "");
  const response = await fetch(baseUrl + path, {
    method: "GET",
    headers: {
      "api-key": apiKey,
      "timestamp": timestamp.toString(),
      "signature": signature,
      "Content-Type": "application/json",
    },
  });
  const data = await response.json() as Record<string, unknown>;
  if (response.ok && data.result) {
    regionCache.set(apiKey, baseUrl);
    const balances = data.result as Array<{
      asset_symbol?: string;
      available_balance?: string;
      available_balance_inr?: string;
      currency?: string | { symbol?: string };
    }>;
    const usdEntry = balances.find(b => {
      const sym = b.asset_symbol
        ?? (typeof b.currency === "string" ? b.currency : b.currency?.symbol);
      return sym === "USD" || sym === "USDT";
    });
    if (usdEntry) {
      const usd = parseFloat(usdEntry.available_balance ?? "0");
      const inr = parseFloat(usdEntry.available_balance_inr ?? "0");
      return {
        success: true,
        usd: Number.isFinite(usd) ? usd : null,
        inr: Number.isFinite(inr) && inr > 0 ? inr : null,
        display: inr > 0 ? `$${usd.toFixed(2)} (₹${inr.toFixed(2)})` : `$${usd.toFixed(2)}`,
        message: "ok",
      };
    }
    return { success: true, usd: 0, inr: null, display: "$0.00", message: "ok" };
  }
  const errorMsg = (data.error as Record<string, unknown>)?.code as string
    || data.message as string
    || "balance fetch failed";
  return { success: false, usd: null, inr: null, display: null, message: errorMsg };
}

export async function getDeltaBalance(apiKey: string, apiSecret: string): Promise<DeltaBalanceSnapshot> {
  try {
    const cached = regionCache.get(apiKey);
    const order = cached ? [cached, cached === DELTA_INDIA_URL ? DELTA_GLOBAL_URL : DELTA_INDIA_URL]
      : [DELTA_INDIA_URL, DELTA_GLOBAL_URL];

    for (const url of order) {
      const r = await tryFetchBalance(url, apiKey, apiSecret);
      if (r.success) return r;
      if (isHardAuthError(r.message)) {
        // Hard auth errors are the same across regions; bail early.
        if (url === order[order.length - 1]) return r;
      }
    }
    return await tryFetchBalance(DELTA_GLOBAL_URL, apiKey, apiSecret);
  } catch (err) {
    logger.warn({ err }, "Delta balance fetch failed");
    return {
      success: false, usd: null, inr: null, display: null,
      message: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function verifyDeltaApiKey(apiKey: string, apiSecret: string): Promise<DeltaBalanceResult> {
  try {
    const indiaResult = await tryVerify(DELTA_INDIA_URL, apiKey, apiSecret);
    if (indiaResult.success) return indiaResult;

    const globalResult = await tryVerify(DELTA_GLOBAL_URL, apiKey, apiSecret);
    if (globalResult.success) return globalResult;

    const errorMsg = indiaResult.message !== globalResult.message
      ? `India: ${indiaResult.message} | Global: ${globalResult.message}`
      : indiaResult.message;

    return { success: false, message: errorMsg };
  } catch (err) {
    logger.error({ err }, "Delta Exchange API verification failed");
    return {
      success: false,
      message: `Network error: ${err instanceof Error ? err.message : "Could not reach Delta Exchange"}`,
    };
  }
}

async function tryPlaceOrder(
  baseUrl: string,
  apiKey: string,
  apiSecret: string,
  symbol: string,
  action: "buy" | "sell",
  quantity: number,
  price: number | undefined,
): Promise<DeltaOrderResult & { httpStatus: number }> {
  const timestamp = Math.floor(Date.now() / 1000);
  const path = "/v2/orders";

  // Delta futures `size` is the number of contracts — must be a positive integer.
  const size = Math.max(1, Math.floor(quantity));

  const orderBody = {
    product_symbol: symbol,
    side: action === "buy" ? "buy" : "sell",
    order_type: price ? "limit_order" : "market_order",
    size,
    ...(price ? { limit_price: price.toString() } : {}),
  };

  const bodyStr = JSON.stringify(orderBody);
  const signature = generateSignature(apiSecret, "POST", timestamp, path, bodyStr);

  const response = await fetch(baseUrl + path, {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "timestamp": timestamp.toString(),
      "signature": signature,
      "Content-Type": "application/json",
    },
    body: bodyStr,
  });

  const data = await response.json() as Record<string, unknown>;
  logger.info(
    { baseUrl, status: response.status, symbol, action, size, response: data },
    "Delta Exchange order response",
  );

  if (response.ok && data.result) {
    regionCache.set(apiKey, baseUrl);
    const result = data.result as {
      id: string;
      average_fill_price?: string | number | null;
      limit_price?: string | number | null;
    };
    const fillPriceRaw = result.average_fill_price;
    const fillPrice = fillPriceRaw == null ? null : Number(fillPriceRaw);
    return {
      httpStatus: response.status,
      success: true,
      orderId: result.id?.toString(),
      message: `Order placed: ${action.toUpperCase()} ${size} ${symbol}`,
      rawResponse: JSON.stringify(data),
      fillPrice: Number.isFinite(fillPrice) && fillPrice! > 0 ? fillPrice : null,
      requestedPrice: price ?? null,
    };
  }

  const errObj = (data.error as Record<string, unknown>) || {};
  const errorCode = (errObj.code as string) || "";
  const errorContext = errObj.context ? ` (${JSON.stringify(errObj.context)})` : "";
  const errorMsg = errorCode
    ? `${errorCode}${errorContext}`
    : (data.message as string) || "Order placement failed";

  return {
    httpStatus: response.status,
    success: false,
    message: errorMsg,
    rawResponse: JSON.stringify(data),
  };
}

export async function placeDeltaOrder(
  apiKey: string,
  apiSecret: string,
  symbol: string,
  action: "buy" | "sell",
  quantity: number,
  price?: number,
): Promise<DeltaOrderResult> {
  try {
    // Try the cached region first (fast path), then the other one.
    const cached = regionCache.get(apiKey);
    const tryOrder = cached
      ? [cached, cached === DELTA_INDIA_URL ? DELTA_GLOBAL_URL : DELTA_INDIA_URL]
      : [DELTA_INDIA_URL, DELTA_GLOBAL_URL];

    let lastResult: (DeltaOrderResult & { httpStatus: number }) | null = null;
    for (const url of tryOrder) {
      const r = await tryPlaceOrder(url, apiKey, apiSecret, symbol, action, quantity, price);
      if (r.success) return r;
      lastResult = r;

      // If it's an auth error AND we still have another region to try,
      // continue. Otherwise bail (no point retrying the same region for
      // insufficient_balance, bad symbol, etc.).
      const looksLikeRegionMismatch =
        r.httpStatus === 401 ||
        r.message.startsWith("invalid_api_key") ||
        r.message.startsWith("Signature Mismatch") ||
        r.message.startsWith("signature_mismatch");

      if (!looksLikeRegionMismatch) break;
    }

    return lastResult ?? {
      success: false,
      message: "Order placement failed (no response)",
    };
  } catch (err) {
    logger.error({ err, symbol, action }, "Delta Exchange order placement failed");
    return {
      success: false,
      message: `Trade execution failed: ${err instanceof Error ? err.message : "Unknown error"}`,
    };
  }
}
