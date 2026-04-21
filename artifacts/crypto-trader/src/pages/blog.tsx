import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/layout/public-layout";
import { Link } from "wouter";
import { BookOpen, Clock, ArrowRight, Search, ArrowLeft, Tag } from "lucide-react";

interface BlogPostListItem {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  isFeatured: boolean;
  publishedAt: string | null;
}

interface BlogPostFull extends BlogPostListItem {
  contentHtml: string;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function useBlogList() {
  return useQuery<BlogPostListItem[]>({
    queryKey: ["public-blog"],
    queryFn: async () => {
      const res = await fetch("/api/public/blog");
      if (!res.ok) throw new Error("Failed to load blog");
      const data = await res.json();
      const posts = Array.isArray(data) ? data : data?.posts;
      return Array.isArray(posts) ? posts : [];
    },
    staleTime: 60_000,
  });
}

export default function BlogPage() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const { data: posts = [], isLoading } = useBlogList();

  useEffect(() => {
    document.title = "Blog · ALPHARAPID — Crypto trading automation guides";
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(posts.map(p => p.category).filter(Boolean));
    return ["All", ...Array.from(set).sort()];
  }, [posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter(p => {
      if (activeCategory !== "All" && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.excerpt ?? "").toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [posts, search, activeCategory]);

  const featured = posts.find(p => p.isFeatured) ?? posts[0];

  return (
    <PublicLayout>
      <section className="px-4 sm:px-6 pt-12 sm:pt-20 pb-10 max-w-6xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-xs text-primary font-medium mb-5">
            <BookOpen className="w-3.5 h-3.5" /> ALPHARAPID Blog
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight mb-4">
            Notes, guides &amp; updates
          </h1>
          <p className="text-base text-muted-foreground max-w-xl mx-auto">
            Tutorials, market thoughts, and product news from the ALPHARAPID team.
          </p>
        </div>

        {featured && !search && activeCategory === "All" && (
          <Link href={`/blog/${featured.slug}`}>
            <article className="group block mb-10 bg-gradient-to-br from-primary/10 via-card to-card border border-primary/25 rounded-2xl p-6 sm:p-10 hover:border-primary/50 transition-colors cursor-pointer">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wide mb-3">
                <span className="px-2 py-0.5 bg-primary/15 rounded">Featured</span>
                <span className="text-muted-foreground normal-case font-medium">{featured.category}</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-muted-foreground font-medium normal-case">{featured.readTime}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 group-hover:text-primary transition-colors">{featured.title}</h2>
              <p className="text-muted-foreground max-w-2xl mb-4">{featured.excerpt}</p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                Read article <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </article>
          </Link>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-8">
          <div className="flex flex-wrap gap-2">
            {categories.map(c => (
              <button
                key={c}
                onClick={() => setActiveCategory(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  activeCategory === c
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search articles..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1,2,3,4,5,6].map(i => <div key={i} className="h-52 bg-card border border-border rounded-xl animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl p-12 text-center">
            <BookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {search ? "No articles match your search." : "No articles published yet. Check back soon."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map(p => <BlogCard key={p.id} post={p} />)}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}

function BlogCard({ post }: { post: BlogPostListItem }) {
  return (
    <Link href={`/blog/${post.slug}`}>
      <article className="group bg-card border border-border rounded-xl overflow-hidden hover:border-primary/40 transition-colors cursor-pointer h-full flex flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded font-medium">
            <Tag className="w-3 h-3" /> {post.category}
          </span>
          <span>·</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {post.readTime}</span>
        </div>
        <h2 className="text-base font-bold text-foreground mb-2 group-hover:text-primary transition-colors line-clamp-2">{post.title}</h2>
        <p className="text-sm text-muted-foreground line-clamp-3 flex-1">{post.excerpt}</p>
        <div className="mt-4 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{formatDate(post.publishedAt)}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-primary">
            Read <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </article>
    </Link>
  );
}

export function BlogPostPage({ slug }: { slug: string }) {
  const { data: post, isLoading, error } = useQuery<BlogPostFull>({
    queryKey: ["public-blog-post", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/blog/${encodeURIComponent(slug)}`);
      if (res.status === 404) throw new Error("Post not found");
      if (!res.ok) throw new Error("Failed to load post");
      return res.json();
    },
  });
  const { data: allPosts = [] } = useBlogList();

  // Update document head for SEO + social sharing
  useEffect(() => {
    if (!post) return;
    document.title = `${post.title} · ALPHARAPID Blog`;
    const setMeta = (name: string, content: string, attr: "name" | "property" = "name") => {
      let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(attr, name); document.head.appendChild(el); }
      el.setAttribute("content", content);
    };
    setMeta("description", post.excerpt);
    setMeta("og:title", post.title, "property");
    setMeta("og:description", post.excerpt, "property");
    setMeta("og:type", "article", "property");
    setMeta("og:url", `https://alpharapid.com/blog/${post.slug}`, "property");
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", post.title);
    setMeta("twitter:description", post.excerpt);
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
    canonical.href = `https://alpharapid.com/blog/${post.slug}`;
  }, [post]);

  const related = useMemo(() => {
    if (!post || !allPosts.length) return [];
    return allPosts
      .filter(p => p.slug !== post.slug)
      .map(p => ({ p, score: p.category === post.category ? 2 : 0 }))
      .sort((a, b) => b.score - a.score || (b.p.publishedAt ?? "").localeCompare(a.p.publishedAt ?? ""))
      .slice(0, 3)
      .map(x => x.p);
  }, [post, allPosts]);

  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 pb-16">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8">
          <ArrowLeft className="w-3.5 h-3.5" /> All articles
        </Link>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-10 bg-card border border-border rounded animate-pulse" />
            <div className="h-4 bg-card border border-border rounded animate-pulse w-2/3" />
            <div className="h-72 bg-card border border-border rounded-xl animate-pulse" />
          </div>
        ) : error || !post ? (
          <div className="border border-dashed border-border rounded-xl p-12 text-center">
            <p className="text-sm text-muted-foreground mb-4">This post doesn't exist or has been unpublished.</p>
            <Link href="/blog" className="text-primary hover:underline text-sm">Back to blog</Link>
          </div>
        ) : (
          <>
            <header className="mb-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-3">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded font-semibold">
                  <Tag className="w-3 h-3" /> {post.category}
                </span>
                <span>·</span>
                <span>{formatDate(post.publishedAt)}</span>
                <span>·</span>
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {post.readTime}</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight leading-tight">{post.title}</h1>
              {post.excerpt && <p className="text-lg text-muted-foreground mt-4">{post.excerpt}</p>}
            </header>

            <div
              className="prose prose-invert max-w-none prose-headings:font-bold prose-h2:text-2xl prose-h2:mt-8 prose-h2:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-primary prose-strong:text-foreground prose-li:text-muted-foreground prose-code:text-primary prose-code:bg-card prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-pre:bg-card prose-pre:border prose-pre:border-border"
              dangerouslySetInnerHTML={{ __html: post.contentHtml || "" }}
            />

            {/* JSON-LD structured data for the article */}
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "BlogPosting",
                  headline: post.title,
                  description: post.excerpt,
                  datePublished: post.publishedAt,
                  author: { "@type": "Organization", name: "ALPHARAPID" },
                  publisher: { "@type": "Organization", name: "ALPHARAPID", logo: { "@type": "ImageObject", url: "https://alpharapid.com/favicon.svg" } },
                  mainEntityOfPage: `https://alpharapid.com/blog/${post.slug}`,
                }),
              }}
            />

            {related.length > 0 && (
              <section className="mt-16 pt-10 border-t border-border">
                <h2 className="text-xl font-bold text-foreground mb-5">Related articles</h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  {related.map(r => (
                    <Link key={r.id} href={`/blog/${r.slug}`}>
                      <article className="group bg-card border border-border rounded-xl p-4 hover:border-primary/40 transition-colors cursor-pointer h-full flex flex-col">
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground mb-2">
                          <span className="px-1.5 py-0.5 bg-primary/10 text-primary rounded font-medium">{r.category}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {r.readTime}</span>
                        </div>
                        <h3 className="text-sm font-bold text-foreground mb-2 group-hover:text-primary transition-colors line-clamp-2">{r.title}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 flex-1">{r.excerpt}</p>
                        <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          Read <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </article>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </article>
    </PublicLayout>
  );
}
