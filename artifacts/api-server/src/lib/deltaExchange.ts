import { createHmac } from "crypto";
import { logger } from "./logger";

const DELTA_GLOBAL_URL = "https://api.delta.exchange";
const DELTA_INDIA_URL = "https://api.india.delta.exchange";

interface DeltaOrderResult {
  success: boolean;
  orderId?: string;
  message: string;
  rawResponse?: string;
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
    const india = await tryFetchBalance(DELTA_INDIA_URL, apiKey, apiSecret);
    if (india.success) return india;
    const global = await tryFetchBalance(DELTA_GLOBAL_URL, apiKey, apiSecret);
    return global;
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

export async function placeDeltaOrder(
  apiKey: string,
  apiSecret: string,
  symbol: string,
  action: "buy" | "sell",
  quantity: number,
  price?: number
): Promise<DeltaOrderResult> {
  const baseUrl = DELTA_INDIA_URL;

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const path = "/v2/orders";

    const orderBody = {
      product_symbol: symbol,
      side: action === "buy" ? "buy" : "sell",
      order_type: price ? "limit_order" : "market_order",
      size: quantity,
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
    logger.info({ baseUrl, status: response.status, symbol, action }, "Delta Exchange order response");

    if (response.ok && data.result) {
      const result = data.result as { id: string };
      return {
        success: true,
        orderId: result.id?.toString(),
        message: `Order placed successfully: ${action.toUpperCase()} ${quantity} ${symbol}`,
        rawResponse: JSON.stringify(data),
      };
    }

    const errorMsg = (data.error as Record<string, unknown>)?.code as string
      || data.message as string
      || "Order placement failed";

    return {
      success: false,
      message: errorMsg,
      rawResponse: JSON.stringify(data),
    };
  } catch (err) {
    logger.error({ err, symbol, action }, "Delta Exchange order placement failed");
    return {
      success: false,
      message: `Trade execution failed: ${err instanceof Error ? err.message : "Unknown error"}`,
    };
  }
}
