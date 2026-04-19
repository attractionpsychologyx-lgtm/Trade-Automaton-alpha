import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { strategiesTable } from "./strategies";

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  strategyId: integer("strategy_id").references(() => strategiesTable.id, { onDelete: "set null" }),
  strategyName: text("strategy_name"),
  symbol: text("symbol").notNull(),
  action: text("action").notNull(),
  status: text("status").notNull(),
  quantity: text("quantity").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Notification = typeof notificationsTable.$inferSelect;
