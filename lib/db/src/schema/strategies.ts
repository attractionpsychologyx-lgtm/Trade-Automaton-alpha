import { pgTable, text, serial, timestamp, boolean, integer, numeric, uniqueIndex, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { apiKeysTable } from "./apiKeys";

export const strategiesTable = pgTable("strategies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  tradingPair: text("trading_pair"),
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
