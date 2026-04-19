import { pgTable, text, serial, timestamp, boolean, integer, uniqueIndex } from "drizzle-orm/pg-core";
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const userStrategiesTable = pgTable("user_strategies", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  strategyId: integer("strategy_id").notNull().references(() => strategiesTable.id, { onDelete: "cascade" }),
  subscribedAt: timestamp("subscribed_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex("user_strategies_user_strategy_idx").on(table.userId, table.strategyId),
]);

export type Strategy = typeof strategiesTable.$inferSelect;
export type InsertStrategy = typeof strategiesTable.$inferInsert;
export type UserStrategy = typeof userStrategiesTable.$inferSelect;
