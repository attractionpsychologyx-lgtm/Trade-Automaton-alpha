import { Router, type IRouter } from "express";
import { and, asc, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import {
  db, blogPostsTable, testimonialsTable, faqsTable,
  tradesTable, strategiesTable, businessSettingsTable,
} from "@workspace/db";
import { requireAdmin } from "../middlewares/auth";

/**
 * Public + admin routes for editorial content (blog, testimonials, FAQs)
 * AND a public live-trades feed used by the homepage ticker.
 *
 * All `/admin/*` mutations are gated by requireAdmin. Public reads are
 * intentionally lightweight: they only return published rows and never
 * leak per-user data.
 */
const router: IRouter = Router();

// ───────────────────────────── PUBLIC ──────────────────────────────

// Lightweight branding endpoint — used by the frontend LogoMark to fetch
// the admin-uploaded logo (if any) and the business name. Cached client-side.
router.get("/public/branding", async (_req, res): Promise<void> => {
  let [row] = await db
    .select({
      businessName: businessSettingsTable.businessName,
      logoUrl: businessSettingsTable.logoUrl,
      faviconUrl: businessSettingsTable.faviconUrl,
      gstEnabled: businessSettingsTable.gstEnabled,
      gstRate: businessSettingsTable.gstRate,
    })
    .from(businessSettingsTable)
    .limit(1);
  if (!row) row = { businessName: "ALPHARAPID", logoUrl: null, faviconUrl: null, gstEnabled: false, gstRate: "18" };
  res.set("Cache-Control", "public, max-age=60");
  res.json(row);
});

router.get("/public/blog", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: blogPostsTable.id,
      slug: blogPostsTable.slug,
      title: blogPostsTable.title,
      excerpt: blogPostsTable.excerpt,
      category: blogPostsTable.category,
      readTime: blogPostsTable.readTime,
      isFeatured: blogPostsTable.isFeatured,
      publishedAt: blogPostsTable.publishedAt,
    })
    .from(blogPostsTable)
    .where(eq(blogPostsTable.isPublished, true))
    .orderBy(desc(blogPostsTable.publishedAt));
  res.json({ posts: rows });
});

router.get("/public/blog/:slug", async (req, res): Promise<void> => {
  const slug = String(req.params.slug || "").trim();
  if (!slug) { res.status(400).json({ error: "Missing slug" }); return; }
  const [post] = await db
    .select()
    .from(blogPostsTable)
    .where(and(eq(blogPostsTable.slug, slug), eq(blogPostsTable.isPublished, true)))
    .limit(1);
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }
  res.json(post);
});

router.get("/public/testimonials", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(testimonialsTable)
    .where(eq(testimonialsTable.isPublished, true))
    .orderBy(asc(testimonialsTable.sortOrder), desc(testimonialsTable.createdAt));
  res.json({ testimonials: rows });
});

router.get("/public/faqs", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(faqsTable)
    .where(eq(faqsTable.isPublished, true))
    .orderBy(asc(faqsTable.category), asc(faqsTable.sortOrder), asc(faqsTable.id));
  res.json({ faqs: rows });
});

/**
 * Anonymized recent closed trades for the homepage "Live trading now" ticker.
 * Returns symbol/side/PnL%/exchange/closed-at — no user, key, or strategy
 * identity ever leaves the server.
 */
router.get("/public/recent-trades", async (req, res): Promise<void> => {
  const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? "15"), 10) || 15, 1), 50);
  const rows = await db
    .select({
      id: tradesTable.id,
      symbol: tradesTable.symbol,
      side: tradesTable.side,
      pnl: tradesTable.pnl,
      pnlPercent: tradesTable.pnlPercent,
      exchange: tradesTable.exchange,
      exitAt: tradesTable.exitAt,
    })
    .from(tradesTable)
    .where(and(eq(tradesTable.status, "closed"), isNotNull(tradesTable.exitAt)))
    .orderBy(desc(tradesTable.exitAt))
    .limit(limit);
  // Map to plain numbers so the client doesn't have to parse numeric strings.
  res.json({
    trades: rows.map((r) => ({
      id: r.id,
      symbol: r.symbol,
      side: r.side,
      pnl: r.pnl != null ? Number(r.pnl) : null,
      pnlPercent: r.pnlPercent != null ? Number(r.pnlPercent) : null,
      exchange: r.exchange,
      closedAt: r.exitAt,
    })),
  });
});

// ───────────────────────────── ADMIN: BLOG ──────────────────────────────

router.get("/admin/blog", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(blogPostsTable).orderBy(desc(blogPostsTable.publishedAt));
  res.json(rows);
});

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

router.post("/admin/blog", requireAdmin, async (req, res): Promise<void> => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const title = String(b.title ?? "").trim();
  const excerpt = String(b.excerpt ?? "").trim();
  if (!title || !excerpt) { res.status(400).json({ error: "Title and excerpt are required" }); return; }
  const slug = String(b.slug ?? slugify(title)) || slugify(title);
  if (!slug) { res.status(400).json({ error: "Could not derive slug from title" }); return; }
  const [exists] = await db.select({ id: blogPostsTable.id }).from(blogPostsTable).where(eq(blogPostsTable.slug, slug)).limit(1);
  if (exists) { res.status(409).json({ error: "A post with this slug already exists" }); return; }
  const [row] = await db.insert(blogPostsTable).values({
    slug,
    title,
    excerpt,
    category: typeof b.category === "string" && b.category ? b.category : "Guide",
    contentHtml: typeof b.contentHtml === "string" ? b.contentHtml : "",
    readTime: typeof b.readTime === "string" && b.readTime ? b.readTime : "5 min read",
    isFeatured: !!b.isFeatured,
    isPublished: b.isPublished === undefined ? true : !!b.isPublished,
  }).returning();
  res.status(201).json(row);
});

router.patch("/admin/blog/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const b = (req.body ?? {}) as Record<string, unknown>;
  const patch: Partial<typeof blogPostsTable.$inferInsert> = {};
  if (typeof b.title === "string") patch.title = b.title.trim();
  if (typeof b.excerpt === "string") patch.excerpt = b.excerpt.trim();
  if (typeof b.slug === "string") patch.slug = slugify(b.slug);
  if (typeof b.category === "string") patch.category = b.category;
  if (typeof b.contentHtml === "string") patch.contentHtml = b.contentHtml;
  if (typeof b.readTime === "string") patch.readTime = b.readTime;
  if (typeof b.isFeatured === "boolean") patch.isFeatured = b.isFeatured;
  if (typeof b.isPublished === "boolean") patch.isPublished = b.isPublished;
  if (Object.keys(patch).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }
  const [row] = await db.update(blogPostsTable).set(patch).where(eq(blogPostsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Post not found" }); return; }
  res.json(row);
});

router.delete("/admin/blog/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(blogPostsTable).where(eq(blogPostsTable.id, id));
  res.json({ success: true });
});

// ───────────────────────────── ADMIN: TESTIMONIALS ──────────────────────────────

router.get("/admin/testimonials", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(testimonialsTable).orderBy(asc(testimonialsTable.sortOrder), desc(testimonialsTable.createdAt));
  res.json(rows);
});

router.post("/admin/testimonials", requireAdmin, async (req, res): Promise<void> => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const name = String(b.name ?? "").trim();
  const message = String(b.message ?? "").trim();
  if (!name || !message) { res.status(400).json({ error: "Name and message are required" }); return; }
  const profitRaw = b.profitAmount;
  const profit = profitRaw == null || profitRaw === "" ? null : Number(profitRaw);
  const [row] = await db.insert(testimonialsTable).values({
    name,
    message,
    location: typeof b.location === "string" && b.location.trim() ? b.location.trim() : null,
    profitAmount: profit != null && Number.isFinite(profit) ? profit.toString() : null,
    rating: typeof b.rating === "number" ? Math.min(Math.max(b.rating, 1), 5) : 5,
    avatarUrl: typeof b.avatarUrl === "string" && b.avatarUrl.trim() ? b.avatarUrl.trim() : null,
    isPublished: b.isPublished === undefined ? true : !!b.isPublished,
    sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : 0,
  }).returning();
  res.status(201).json(row);
});

router.patch("/admin/testimonials/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const b = (req.body ?? {}) as Record<string, unknown>;
  const patch: Partial<typeof testimonialsTable.$inferInsert> = {};
  if (typeof b.name === "string") patch.name = b.name.trim();
  if (typeof b.message === "string") patch.message = b.message.trim();
  if ("location" in b) patch.location = typeof b.location === "string" && b.location.trim() ? b.location.trim() : null;
  if ("profitAmount" in b) {
    const n = b.profitAmount == null || b.profitAmount === "" ? null : Number(b.profitAmount);
    patch.profitAmount = n != null && Number.isFinite(n) ? n.toString() : null;
  }
  if (typeof b.rating === "number") patch.rating = Math.min(Math.max(b.rating, 1), 5);
  if ("avatarUrl" in b) patch.avatarUrl = typeof b.avatarUrl === "string" && b.avatarUrl.trim() ? b.avatarUrl.trim() : null;
  if (typeof b.isPublished === "boolean") patch.isPublished = b.isPublished;
  if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
  if (Object.keys(patch).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }
  const [row] = await db.update(testimonialsTable).set(patch).where(eq(testimonialsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Testimonial not found" }); return; }
  res.json(row);
});

router.delete("/admin/testimonials/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(testimonialsTable).where(eq(testimonialsTable.id, id));
  res.json({ success: true });
});

// ───────────────────────────── ADMIN: FAQs ──────────────────────────────

router.get("/admin/faqs", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(faqsTable).orderBy(asc(faqsTable.category), asc(faqsTable.sortOrder), asc(faqsTable.id));
  res.json(rows);
});

router.post("/admin/faqs", requireAdmin, async (req, res): Promise<void> => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const question = String(b.question ?? "").trim();
  const answer = String(b.answer ?? "").trim();
  if (!question || !answer) { res.status(400).json({ error: "Question and answer are required" }); return; }
  const [row] = await db.insert(faqsTable).values({
    question,
    answer,
    category: typeof b.category === "string" && b.category.trim() ? b.category.trim() : "General",
    sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : 0,
    isPublished: b.isPublished === undefined ? true : !!b.isPublished,
  }).returning();
  res.status(201).json(row);
});

router.patch("/admin/faqs/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const b = (req.body ?? {}) as Record<string, unknown>;
  const patch: Partial<typeof faqsTable.$inferInsert> = {};
  if (typeof b.question === "string") patch.question = b.question.trim();
  if (typeof b.answer === "string") patch.answer = b.answer.trim();
  if (typeof b.category === "string") patch.category = b.category.trim() || "General";
  if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
  if (typeof b.isPublished === "boolean") patch.isPublished = b.isPublished;
  if (Object.keys(patch).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }
  const [row] = await db.update(faqsTable).set(patch).where(eq(faqsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "FAQ not found" }); return; }
  res.json(row);
});

router.delete("/admin/faqs/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(faqsTable).where(eq(faqsTable.id, id));
  res.json({ success: true });
});

// silence unused
void inArray; void gte; void strategiesTable; void sql;

export default router;
