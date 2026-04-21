import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/layout/public-layout";
import { Link } from "wouter";
import { BookOpen, Clock, ArrowRight, Search, ArrowLeft } from "lucide-react";

interface BlogPostPublic {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  coverImageUrl: string | null;
  authorName: string | null;
  publishedAt: string | null;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function readingTime(content: string): string {
  const words = content.split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
}

export default function BlogPage() {
  const [search, setSearch] = useState("");
  const { data: posts = [], isLoading } = useQuery<BlogPostPublic[]>({
    queryKey: ["public-blog"],
    queryFn: async () => {
      const res = await fetch("/api/public/blog");
      if (!res.ok) throw new Error("Failed to load blog");
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    staleTime: 60_000,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(p =>
      p.title.toLowerCase().includes(q) ||
      (p.excerpt ?? "").toLowerCase().includes(q)
    );
  }, [posts, search]);

  return (
    <PublicLayout>
      <section className="px-4 sm:px-6 pt-12 sm:pt-20 pb-10 max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-xs text-primary font-medium mb-5">
            <BookOpen className="w-3.5 h-3.5" /> Blog
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight mb-4">
            Notes, guides &amp; updates
          </h1>
          <p className="text-base text-muted-foreground max-w-xl mx-auto">
            Tutorials, market thoughts, and product news from the ALPHARAPID team.
          </p>
        </div>

        <div className="relative max-w-md mx-auto mb-10">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search articles..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 gap-5">
            {[1,2,3,4].map(i => <div key={i} className="h-48 bg-card border border-border rounded-xl animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl p-12 text-center">
            <BookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {search ? "No articles match your search." : "No articles published yet. Check back soon."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-5">
            {filtered.map(p => (
              <Link key={p.id} href={`/blog/${p.slug}`}>
                <article className="group bg-card border border-border rounded-xl overflow-hidden hover:border-primary/40 transition-colors cursor-pointer h-full flex flex-col">
                  {p.coverImageUrl && (
                    <div className="aspect-[16/9] bg-muted overflow-hidden">
                      <img src={p.coverImageUrl} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                      <span>{formatDate(p.publishedAt)}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {readingTime(p.content)}</span>
                    </div>
                    <h2 className="text-lg font-bold text-foreground mb-2 group-hover:text-primary transition-colors">{p.title}</h2>
                    {p.excerpt && <p className="text-sm text-muted-foreground line-clamp-3 flex-1">{p.excerpt}</p>}
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                      Read article <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}

export function BlogPostPage({ slug }: { slug: string }) {
  const { data: post, isLoading, error } = useQuery<BlogPostPublic>({
    queryKey: ["public-blog-post", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/blog/${encodeURIComponent(slug)}`);
      if (res.status === 404) throw new Error("Post not found");
      if (!res.ok) throw new Error("Failed to load post");
      return res.json();
    },
  });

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
              <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                <span>{formatDate(post.publishedAt)}</span>
                <span>·</span>
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {readingTime(post.content)}</span>
                {post.authorName && <><span>·</span><span>{post.authorName}</span></>}
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight leading-tight">{post.title}</h1>
              {post.excerpt && <p className="text-lg text-muted-foreground mt-4">{post.excerpt}</p>}
            </header>

            {post.coverImageUrl && (
              <img src={post.coverImageUrl} alt={post.title} className="w-full rounded-xl border border-border mb-8" />
            )}

            <div
              className="prose prose-invert max-w-none prose-headings:font-bold prose-h2:text-2xl prose-h2:mt-8 prose-h2:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-primary prose-strong:text-foreground prose-li:text-muted-foreground"
              dangerouslySetInnerHTML={{ __html: renderContent(post.content) }}
            />
          </>
        )}
      </article>
    </PublicLayout>
  );
}

/**
 * Lightweight content renderer: if the post body looks like HTML (contains a
 * tag), pass it through; otherwise treat it as plain text and convert paragraph
 * breaks. Admin-supplied content is trusted (admins can already edit anything).
 */
function renderContent(raw: string): string {
  if (/<\w+[^>]*>/.test(raw)) return raw;
  return raw
    .split(/\n{2,}/)
    .map(p => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("\n");
}
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
