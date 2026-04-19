import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";

export const strategySettingsTable = pgTable("strategy_settings", {
  id: serial("id").primaryKey(),
  strategyName: text("strategy_name").notNull().default("My TradingView Strategy"),
  description: text("description"),
  tradingPairs: text("trading_pairs").array().notNull().default([]),
  defaultQuantity: text("default_quantity").notNull().default("1"),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type StrategySettings = typeof strategySettingsTable.$inferSelect;
