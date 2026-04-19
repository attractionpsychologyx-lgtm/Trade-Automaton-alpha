import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { strategiesTable } from "./strategies";

export const webhookLogsTable = pgTable("webhook_logs", {
  id: serial("id").primaryKey(),
  strategyId: integer("strategy_id").references(() => strategiesTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  symbol: text("symbol").notNull(),
  price: text("price"),
  algorithm: text("algorithm"),
  usersProcessed: integer("users_processed").notNull().default(0),
  tradesExecuted: integer("trades_executed").notNull().default(0),
  errors: integer("errors").notNull().default(0),
  rawPayload: text("raw_payload").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertWebhookLogSchema = createInsertSchema(webhookLogsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;
export type WebhookLog = typeof webhookLogsTable.$inferSelect;
