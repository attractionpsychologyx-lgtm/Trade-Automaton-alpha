import { pgTable, text, serial, timestamp, boolean, integer, numeric } from "drizzle-orm/pg-core";

/**
 * Customer testimonials shown on the public homepage.
 *
 * Admins create/edit/delete from /admin/testimonials. Only published
 * rows are surfaced publicly. `profitAmount` is shown as e.g. "+$1,240"
 * when set, otherwise omitted.
 */
export const testimonialsTable = pgTable("testimonials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location"),
  message: text("message").notNull(),
  profitAmount: numeric("profit_amount", { precision: 18, scale: 2 }),
  rating: integer("rating").notNull().default(5),
  avatarUrl: text("avatar_url"),
  isPublished: boolean("is_published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Testimonial = typeof testimonialsTable.$inferSelect;
export type InsertTestimonial = typeof testimonialsTable.$inferInsert;
