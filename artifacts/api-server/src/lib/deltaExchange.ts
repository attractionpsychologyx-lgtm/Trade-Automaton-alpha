import { createHmac } from "crypto";
import { logger } from "./logger";

const DELTA_BASE_URL = "https://api.delta.exchange";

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

export async function verifyDeltaApiKey(apiKey: string, apiSecret: string): Promise<DeltaBalanceResult> {
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const path = "/v2/wallet/balances";
    const signature = generateSignature(apiSecret, "GET", timestamp, path, "");

    const response = await fetch(DELTA_BASE_URL + path, {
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
      const balances = data.result as Array<{ currency: string; available_balance: string }>;
      const usdtBalance = balances.find(b => b.currency === "USDT");
      return {
        success: true,
        balance: usdtBalance ? `${usdtBalance.available_balance} USDT` : "Connected",
        message: "API keys are valid and connected to Delta Exchange",
      };
    }

    return {
      success: false,
      message: (data.message as string) || "Invalid API keys or connection failed",
    };
  } catch (err) {
    logger.error({ err }, "Delta Exchange API verification failed");
    return {
      success: false,
      message: "Failed to connect to Delta Exchange. Check your API keys.",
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

    const response = await fetch(DELTA_BASE_URL + path, {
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

    if (response.ok && data.result) {
      const result = data.result as { id: string };
      return {
        success: true,
        orderId: result.id?.toString(),
        message: `Order placed successfully: ${action.toUpperCase()} ${quantity} ${symbol}`,
        rawResponse: JSON.stringify(data),
      };
    }

    return {
      success: false,
      message: (data.message as string) || "Order placement failed",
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
