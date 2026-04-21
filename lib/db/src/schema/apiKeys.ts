import { pgTable, text, serial, timestamp, integer, numeric, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

/**
 * Connected exchange accounts.
 *
 * One user may connect up to MAX_API_KEYS_PER_USER (3) exchange accounts
 * (e.g. Binance + Bybit + Delta, or three sub-accounts on the same exchange).
 * The webhook fans trades out across every connected key for the user, so
 * signals are mirrored across all connected accounts.
 *
 * The `MAX_API_KEYS_PER_USER` limit is enforced in `routes/apiKeys.ts`.
 */
export const apiKeysTable = pgTable(
  "api_keys",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    label: text("label"), // optional human-friendly nickname (e.g. "Main Bybit")
    exchange: text("exchange").notNull().default("delta_exchange"),
    encryptedApiKey: text("encrypted_api_key").notNull(),
    encryptedApiSecret: text("encrypted_api_secret").notNull(),
    maskedApiKey: text("masked_api_key").notNull(),
    // Per-account trade quantity. Different exchanges use different units
    // (Delta = contracts, Binance USD-M = base asset like 0.01 BTC), and a
    // user may fund their accounts with very different amounts — so each
    // connected account stores its own final quantity to send per signal.
    // Falls back to the user-level `tradeQuantity` if NULL (legacy rows).
    tradeQuantity: numeric("trade_quantity", { precision: 18, scale: 8 }),
    // Account-level kill switch. When true, the webhook fan-out skips this
    // account entirely (no orders are placed). Re-enable from the API Keys
    // page to resume. Default false so existing accounts keep trading.
    isPaused: boolean("is_paused").notNull().default(false),
    // User-set max realised loss for the current calendar day in account
    // currency (USD-equivalent). Once today's realised P&L on this account
    // dips at or below `-maxDailyLoss`, the webhook fan-out skips this
    // account until the next UTC day. NULL = no limit.
    maxDailyLoss: numeric("max_daily_loss", { precision: 18, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => [index("api_keys_user_idx").on(table.userId)],
);

export const insertApiKeySchema = createInsertSchema(apiKeysTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertApiKey = z.infer<typeof insertApiKeySchema>;
export type ApiKey = typeof apiKeysTable.$inferSelect;
