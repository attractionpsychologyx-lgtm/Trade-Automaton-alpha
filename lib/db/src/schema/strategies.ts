import { pgTable, text, serial, timestamp, boolean, integer, numeric, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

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
 * One subscription per user — enforced at the DB level.
 *
 * The unique index is on `userId` ALONE (not the (user, strategy) pair) so
 * a user can be subscribed to at most one strategy at any time. The subscribe
 * endpoint deletes any prior row before inserting the new one to keep this
 * constraint clean.
 */
export const userStrategiesTable = pgTable("user_strategies", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  strategyId: integer("strategy_id").notNull().references(() => strategiesTable.id, { onDelete: "cascade" }),
  subscribedAt: timestamp("subscribed_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex("user_strategies_user_unique_idx").on(table.userId),
]);

export type Strategy = typeof strategiesTable.$inferSelect;
export type InsertStrategy = typeof strategiesTable.$inferInsert;
export type UserStrategy = typeof userStrategiesTable.$inferSelect;
