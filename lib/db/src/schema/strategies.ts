import { pgTable, text, serial, timestamp, boolean, integer, numeric, uniqueIndex, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { apiKeysTable } from "./apiKeys";

export const strategiesTable = pgTable("strategies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  // Base asset for the strategy (e.g. "BTC", "ETH", "SOL"). When set, the
  // dispatcher auto-derives the per-exchange symbol on the fly:
  //   Delta Exchange    → `${BASE}USD`   (e.g. "ETHUSD")
  //   Binance USD-M Fut → `${BASE}USDT`  (e.g. "ETHUSDT")
  // This means an admin can set ONE base asset and the same strategy works
  // on every supported exchange (current and future) without per-exchange
  // configuration. The per-exchange override fields below let an admin pin
  // a specific symbol when the default convention doesn't apply (e.g. inverse
  // perps, perpetual vs spot, non-USDT quote, etc.).
  baseAsset: text("base_asset"),

  // Per-exchange symbol overrides. NULL means "use baseAsset to derive".
  // When set, this exact value is sent to the exchange and overrides the
  // baseAsset-derived default for that exchange only.
  tradingPair: text("trading_pair"),
  binanceSymbol: text("binance_symbol"),
  timeframe: text("timeframe"),
  defaultQuantity: text("default_quantity").notNull().default("1"),
  webhookSecret: text("webhook_secret").notNull(),
  isActive: boolean("is_active").notNull().default(true),

  // ── Admin "past performance" overrides ──────────────────────────────
  // When any of these are set, the strategy-performance API surfaces the
  // override value instead of the value computed from real closed trades.
  // Used for displaying historical / marketing performance to prospects
  // before live trades have accumulated. NULL = use computed value.
  overrideTotalTrades: integer("override_total_trades"),
  overrideClosedTrades: integer("override_closed_trades"),
  overrideWinningTrades: integer("override_winning_trades"),
  overrideLosingTrades: integer("override_losing_trades"),
  overrideWinRate: numeric("override_win_rate", { precision: 6, scale: 2 }),
  overrideTotalPnl: numeric("override_total_pnl", { precision: 24, scale: 8 }),
  overrideAveragePnl: numeric("override_average_pnl", { precision: 24, scale: 8 }),
  overrideBestTradePnl: numeric("override_best_trade_pnl", { precision: 24, scale: 8 }),
  overrideWorstTradePnl: numeric("override_worst_trade_pnl", { precision: 24, scale: 8 }),
  overrideMaxDrawdown: numeric("override_max_drawdown", { precision: 24, scale: 8 }),
  overrideMaxDrawdownPercent: numeric("override_max_drawdown_percent", { precision: 6, scale: 2 }),

  // Last signal direction emitted by this strategy (for any symbol). Used by
  // the new-subscriber safety gate: if a strategy is "in flight" (has emitted
  // a signal within the recent past), new subscriptions start in
  // `pendingEntry = true` state so they don't get caught taking the OPPOSITE
  // side of an exit signal they never entered.
  lastSignalAction: text("last_signal_action"),         // 'buy' | 'sell' | null
  lastSignalAt: timestamp("last_signal_at", { withTimezone: true }),

  // Position state of the strategy itself, derived from the latest webhook
  // payload. We try to detect "exit/close" intent from the raw action token
  // (e.g. "exit_long", "buy_to_close", "sell_to_close") *before* it gets
  // normalised to plain buy/sell. Any non-exit signal flips this to TRUE;
  // an explicit exit signal flips it back to FALSE. This is the single
  // source of truth for the new-subscriber safety gate — far more reliable
  // than guessing from a time window.
  hasOpenPosition: boolean("has_open_position").notNull().default(false),

  // Safety watchdog: if a strategy has been "in position" for longer than
  // this many minutes without an explicit exit signal, the server will
  // automatically force-flat all subscribed accounts (sending a reduce-only
  // opposite-direction order). NULL disables the watchdog for this
  // strategy. The value is set per-strategy by an admin.
  maxTradeDurationMinutes: integer("max_trade_duration_minutes"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

/**
 * One subscription per CONNECTED EXCHANGE ACCOUNT.
 *
 * A user with three connected accounts (see `MAX_API_KEYS_PER_USER`) can
 * subscribe each account to its own strategy, or run the same strategy on
 * multiple accounts. The DB-level UNIQUE on `apiKeyId` enforces "one strategy
 * per account" — you can't double-subscribe the same exchange account to two
 * strategies. `apiKeyId` cascade-deletes so removing a connected account
 * automatically clears its subscription.
 *
 * `userId` is denormalised here to keep webhook fan-out queries cheap (we can
 * filter by user without an extra join through api_keys).
 */
export const userStrategiesTable = pgTable("user_strategies", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  strategyId: integer("strategy_id").notNull().references(() => strategiesTable.id, { onDelete: "cascade" }),
  apiKeyId: integer("api_key_id").notNull().references(() => apiKeysTable.id, { onDelete: "cascade" }),
  subscribedAt: timestamp("subscribed_at", { withTimezone: true }).notNull().defaultNow(),

  // ── Mid-trade safety gate ─────────────────────────────────────────────
  // When a user subscribes to a strategy that is already "in flight"
  // (`strategy.lastSignalAction != null`), this flag is set to TRUE so the
  // webhook dispatcher skips them. Without this, a subscriber who joins
  // after a BUY entry would receive the matching SELL exit and end up with
  // an opposite-direction position they never intended.
  // The user explicitly clears this from the UI ("Start trading now") when
  // they're ready to take the next signal.
  pendingEntry: boolean("pending_entry").notNull().default(false),
  pendingReason: text("pending_reason"),
}, table => [
  // One strategy per account (the actual business rule).
  uniqueIndex("user_strategies_api_key_unique_idx").on(table.apiKeyId),
  // Speeds up the per-strategy fan-out join in the webhook handler.
  index("user_strategies_strategy_idx").on(table.strategyId),
  index("user_strategies_user_idx").on(table.userId),
]);

export type Strategy = typeof strategiesTable.$inferSelect;
export type InsertStrategy = typeof strategiesTable.$inferInsert;
export type UserStrategy = typeof userStrategiesTable.$inferSelect;
