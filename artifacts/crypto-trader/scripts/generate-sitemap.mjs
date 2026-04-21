#!/usr/bin/env node
/**
 * Generate `public/sitemap.xml` by reading published blog post slugs from
 * the database. Falls back to a static sitemap (marketing pages only) if
 * DATABASE_URL is not available so the build never fails on a fresh clone.
 *
 * Run automatically as part of `pnpm build` (see package.json).
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, "..", "public", "sitemap.xml");
const SITE = process.env.SITE_URL || "https://alpharapid.com";

const STATIC_URLS = [
  { loc: "/",                       priority: 1.0,  changefreq: "weekly" },
  { loc: "/our-strategies",         priority: 0.9,  changefreq: "weekly" },
  { loc: "/how-to-connect",         priority: 0.8,  changefreq: "monthly" },
  { loc: "/how-to-connect-delta",   priority: 0.8,  changefreq: "monthly" },
  { loc: "/how-to-connect-binance", priority: 0.8,  changefreq: "monthly" },
  { loc: "/blog",                   priority: 0.8,  changefreq: "daily" },
  { loc: "/contact",                priority: 0.5,  changefreq: "yearly" },
  { loc: "/privacy",                priority: 0.3,  changefreq: "yearly" },
  { loc: "/terms",                  priority: 0.3,  changefreq: "yearly" },
  { loc: "/disclaimer",             priority: 0.3,  changefreq: "yearly" },
  { loc: "/refund",                 priority: 0.3,  changefreq: "yearly" },
  { loc: "/aml-kyc",                priority: 0.3,  changefreq: "yearly" },
  { loc: "/cookies",                priority: 0.3,  changefreq: "yearly" },
];

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeIsoDate(value, fallback) {
  try {
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return fallback;
    return d.toISOString().slice(0, 10);
  } catch {
    return fallback;
  }
}

async function fetchBlogSlugs() {
  if (!process.env.DATABASE_URL) return [];
  let client;
  try {
    const { default: pg } = await import("pg");
    client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    const r = await client.query(
      "SELECT slug, COALESCE(updated_at, published_at, created_at) AS lastmod FROM blog_posts WHERE is_published = true ORDER BY published_at DESC",
    );
    return r.rows;
  } catch (e) {
    console.warn("[sitemap] could not read blog_posts, skipping dynamic entries:", e.message);
    return [];
  } finally {
    if (client) {
      try { await client.end(); } catch { /* swallow */ }
    }
  }
}

function urlEntry({ loc, lastmod, priority, changefreq }) {
  const parts = [`  <url>`, `    <loc>${escapeXml(SITE + loc)}</loc>`];
  if (lastmod) parts.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  if (changefreq) parts.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
  if (priority != null) parts.push(`    <priority>${priority.toFixed(1)}</priority>`);
  parts.push(`  </url>`);
  return parts.join("\n");
}

const today = new Date().toISOString().slice(0, 10);
const blogSlugs = await fetchBlogSlugs();

const all = [
  ...STATIC_URLS.map(u => ({ ...u, lastmod: today })),
  ...blogSlugs.map(b => ({
    loc: `/blog/${b.slug}`,
    lastmod: safeIsoDate(b.lastmod, today),
    changefreq: "monthly",
    priority: 0.7,
  })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${all.map(urlEntry).join("\n")}
</urlset>
`;

writeFileSync(OUT, xml, "utf8");
console.log(`[sitemap] wrote ${all.length} URLs (${blogSlugs.length} blog posts) to ${OUT}`);
