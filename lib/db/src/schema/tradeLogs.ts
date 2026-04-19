import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const tradeLogsTable = pgTable("trade_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),
  action: text("action").notNull(),
  quantity: text("quantity").notNull(),
  price: text("price"),
  status: text("status").notNull().default("pending"),
  errorMessage: text("error_message"),
  algorithm: text("algorithm"),
  exchange: text("exchange").notNull().default("delta_exchange"),
  rawResponse: text("raw_response"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTradeLogSchema = createInsertSchema(tradeLogsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTradeLog = z.infer<typeof insertTradeLogSchema>;
export type TradeLog = typeof tradeLogsTable.$inferSelect;
