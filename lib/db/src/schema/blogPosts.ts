import { pgTable, text, serial, timestamp, boolean, index } from "drizzle-orm/pg-core";

/**
 * Admin-managed blog posts.
 *
 * Replaces the previously hardcoded POSTS array in the public blog page.
 * Admins create/edit/delete posts from /admin/blog. The public site
 * reads only `is_published = true` rows.
 *
 * `content` is stored as raw HTML (sanitized at admin write time at the
 * route layer if needed). `category` is a free-form short string so
 * admins can introduce new sections without a schema change.
 */
export const blogPostsTable = pgTable(
  "blog_posts",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    category: text("category").notNull().default("Guide"),
    contentHtml: text("content_html").notNull().default(""),
    readTime: text("read_time").notNull().default("5 min read"),
    isFeatured: boolean("is_featured").notNull().default(false),
    isPublished: boolean("is_published").notNull().default(true),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [index("blog_posts_published_idx").on(t.isPublished, t.publishedAt)],
);

export type BlogPost = typeof blogPostsTable.$inferSelect;
export type InsertBlogPost = typeof blogPostsTable.$inferInsert;
