import { pgTable, text, serial, timestamp, integer, numeric, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { strategiesTable } from "./strategies";
import { apiKeysTable } from "./apiKeys";

/**
 * Round-trip trades table.
 *
 * Each row represents one complete position (entry + exit) executed on ONE
 * specific connected exchange account. Since a user may have up to three
 * connected accounts (see `MAX_API_KEYS_PER_USER`), the same signal will fan
 * out to multiple rows — one per account — so each account's PnL is tracked
 * independently. The webhook handler `upsertTradeFromExecution` inserts a new
 * row when a position opens and updates the same row when an opposite signal
 * closes it, scoped by `(userId, strategyId, symbol, apiKeyId)`.
 *
 * `apiKeyId` is nullable for backwards compatibility with rows written before
 * the multi-key feature shipped; new rows always populate it.
 *
 * `tradeLogs` continues to record every individual fill for raw debugging.
 * `trades` is the source of truth for performance metrics (PnL, win-rate, drawdown).
 */
export const tradesTable = pgTable(
  "trades",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    strategyId: integer("strategy_id").notNull().references(() => strategiesTable.id, { onDelete: "cascade" }),
    apiKeyId: integer("api_key_id").references(() => apiKeysTable.id, { onDelete: "set null" }),
    symbol: text("symbol").notNull(),
    side: text("side").notNull(), // 'long' | 'short'
    status: text("status").notNull().default("open"), // 'open' | 'closed'
    quantity: numeric("quantity", { precision: 24, scale: 8 }).notNull(),
    entryPrice: numeric("entry_price", { precision: 24, scale: 8 }).notNull(),
    exitPrice: numeric("exit_price", { precision: 24, scale: 8 }),
    pnl: numeric("pnl", { precision: 24, scale: 8 }),
    pnlPercent: numeric("pnl_percent", { precision: 12, scale: 4 }),
    exchange: text("exchange").notNull().default("delta_exchange"),
    entryAt: timestamp("entry_at", { withTimezone: true }).notNull().defaultNow(),
    exitAt: timestamp("exit_at", { withTimezone: true }),
  },
  (table) => [
    index("trades_strategy_status_idx").on(table.strategyId, table.status),
    index("trades_user_strategy_idx").on(table.userId, table.strategyId),
    // Open-position lookup MUST include apiKeyId so concurrent fan-out fills
    // for the same user/strategy/symbol on different accounts do not race
    // on the same row.
    index("trades_open_lookup_idx").on(table.userId, table.strategyId, table.symbol, table.apiKeyId, table.status),
    index("trades_exit_at_idx").on(table.exitAt),
  ],
);

export type Trade = typeof tradesTable.$inferSelect;
export type InsertTrade = typeof tradesTable.$inferInsert;
