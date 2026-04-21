import { verifyDeltaApiKey, getDeltaBalance, placeDeltaOrder } from "./deltaExchange";
import { verifyBinanceApiKey, getBinanceBalance, placeBinanceOrder } from "./binance";

/**
 * Single dispatcher for all supported exchanges. Every route / background job
 * that needs to talk to an exchange goes through here so adding a new exchange
 * is a one-file change.
 *
 * The `exchange` field on `api_keys.exchange` is the discriminator. Default is
 * "delta_exchange" for backwards-compatibility with all keys created before
 * Binance was added.
 */

export type SupportedExchange = "delta_exchange" | "binance_futures";

export const SUPPORTED_EXCHANGES: ReadonlyArray<SupportedExchange> = [
  "delta_exchange",
  "binance_futures",
];

export const EXCHANGE_LABELS: Record<SupportedExchange, string> = {
  delta_exchange: "Delta Exchange (India / Global)",
  binance_futures: "Binance USD-M Futures",
};

export function isSupportedExchange(value: unknown): value is SupportedExchange {
  return typeof value === "string" && (SUPPORTED_EXCHANGES as readonly string[]).includes(value);
}

function normalise(exchange: string | null | undefined): SupportedExchange {
  return isSupportedExchange(exchange) ? exchange : "delta_exchange";
}

export interface VerifyResult {
  success: boolean;
  message: string;
  balance?: string;
}

export interface BalanceSnapshot {
  success: boolean;
  usd: number | null;
  inr: number | null;
  display: string | null;
  message: string;
}

export interface OrderResult {
  success: boolean;
  orderId?: string;
  message: string;
  rawResponse?: string;
  fillPrice?: number | null;
  requestedPrice?: number | null;
}

interface PlaceOrderOpts {
  limitPrice?: number;
  clientOrderId?: string;
  reduceOnly?: boolean;
}

export async function verifyExchangeKey(
  exchange: string | null | undefined,
  apiKey: string,
  apiSecret: string,
): Promise<VerifyResult> {
  switch (normalise(exchange)) {
    case "binance_futures":
      return verifyBinanceApiKey(apiKey, apiSecret);
    case "delta_exchange":
    default:
      return verifyDeltaApiKey(apiKey, apiSecret);
  }
}

export async function getExchangeBalance(
  exchange: string | null | undefined,
  apiKey: string,
  apiSecret: string,
): Promise<BalanceSnapshot> {
  switch (normalise(exchange)) {
    case "binance_futures":
      return getBinanceBalance(apiKey, apiSecret);
    case "delta_exchange":
    default:
      return getDeltaBalance(apiKey, apiSecret);
  }
}

export async function placeExchangeOrder(
  exchange: string | null | undefined,
  apiKey: string,
  apiSecret: string,
  symbol: string,
  action: "buy" | "sell",
  quantity: number,
  opts: PlaceOrderOpts = {},
): Promise<OrderResult> {
  switch (normalise(exchange)) {
    case "binance_futures":
      return placeBinanceOrder(apiKey, apiSecret, symbol, action, quantity, opts);
    case "delta_exchange":
    default:
      return placeDeltaOrder(apiKey, apiSecret, symbol, action, quantity, opts);
  }
}

/**
 * Per-strategy symbol resolver. A single strategy can list a different
 * symbol per exchange (e.g. "ETHUSD" on Delta, "ETHUSDT" on Binance).
 * Returns null when the strategy is not configured for the given exchange,
 * so the webhook dispatcher can skip those subscribers cleanly.
 */
export function resolveSymbolForExchange(
  exchange: string | null | undefined,
  strategy: { tradingPair: string | null; binanceSymbol: string | null },
): string | null {
  switch (normalise(exchange)) {
    case "binance_futures":
      return strategy.binanceSymbol && strategy.binanceSymbol.trim() !== ""
        ? strategy.binanceSymbol
        : null;
    case "delta_exchange":
    default:
      return strategy.tradingPair && strategy.tradingPair.trim() !== ""
        ? strategy.tradingPair
        : null;
  }
}
