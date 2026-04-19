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

interface PlaceOrderOpts {
  /**
   * Force-limit order at this price. When undefined (the common case for
   * TradingView alerts), we always send a MARKET order regardless of whether
   * a tracking price was passed via the alert payload. This prevents the
   * common footgun where someone puts `"price": "{{close}}"` in their alert
   * template and accidentally ends up placing limit orders that never fill.
   */
  limitPrice?: number;
  /**
   * Idempotency key. Delta rejects orders with a duplicate client_order_id
   * for the same API key, so passing a stable key per signal (e.g.
   * `webhookLogId:userId`) makes TradingView's automatic retries safe.
   */
  clientOrderId?: string;
  /**
   * When true, sends `reduce_only: true` so the order can only reduce an
   * existing position — never accidentally flip into the opposite side.
   * Useful for "exit" signals from TradingView strategies.
   */
  reduceOnly?: boolean;
}

async function tryPlaceOrder(
  baseUrl: string,
  apiKey: string,
  apiSecret: string,
  symbol: string,
  action: "buy" | "sell",
  quantity: number,
  opts: PlaceOrderOpts,
): Promise<DeltaOrderResult & { httpStatus: number }> {
  const timestamp = Math.floor(Date.now() / 1000);
  const path = "/v2/orders";

  // Delta futures `size` is the number of contracts — must be a positive integer.
  const size = Math.max(1, Math.floor(quantity));
  const isLimit = typeof opts.limitPrice === "number" && opts.limitPrice > 0;

  const orderBody: Record<string, unknown> = {
    product_symbol: symbol,
    side: action === "buy" ? "buy" : "sell",
    order_type: isLimit ? "limit_order" : "market_order",
    size,
    // ioc on market orders: cancel any portion that doesn't fill instantly
    // so we never end up with a passive resting order from a "market" intent.
    time_in_force: isLimit ? "gtc" : "ioc",
  };
  if (isLimit) orderBody.limit_price = opts.limitPrice!.toString();
  if (opts.clientOrderId) orderBody.client_order_id = opts.clientOrderId;
  if (opts.reduceOnly) orderBody.reduce_only = true;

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
      requestedPrice: opts.limitPrice ?? null,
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
  opts: PlaceOrderOpts = {},
): Promise<DeltaOrderResult> {
  try {
    // Try the cached region first (fast path), then the other one.
    const cached = regionCache.get(apiKey);
    const tryOrder = cached
      ? [cached, cached === DELTA_INDIA_URL ? DELTA_GLOBAL_URL : DELTA_INDIA_URL]
      : [DELTA_INDIA_URL, DELTA_GLOBAL_URL];

    let lastResult: (DeltaOrderResult & { httpStatus: number }) | null = null;
    for (const url of tryOrder) {
      const r = await tryPlaceOrder(url, apiKey, apiSecret, symbol, action, quantity, opts);

      // Idempotency hit — Delta saw this client_order_id before. That means a
      // previous attempt already succeeded; treat as success so retries stay
      // safe and we don't double-count failures.
      if (!r.success && (r.message.startsWith("client_order_id_already_exists")
        || r.message.startsWith("duplicate_client_order_id"))) {
        logger.info({ clientOrderId: opts.clientOrderId, symbol, action }, "Idempotent duplicate suppressed");
        return {
          success: true,
          message: "Order already placed (idempotent retry suppressed)",
          rawResponse: r.rawResponse,
        };
      }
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
