import { useState } from "react";
import { PublicLayout } from "@/components/layout/public-layout";
import { Link } from "wouter";
import { BookOpen, Clock, Tag, ArrowRight, Search } from "lucide-react";

interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  date: string;
  featured?: boolean;
}

const POSTS: BlogPost[] = [
  {
    slug: "what-is-delta-exchange-india",
    title: "What is Delta Exchange India? A Complete Guide for Crypto Traders",
    excerpt: "Delta Exchange India is one of India's fastest-growing crypto derivatives exchanges. In this guide, we cover what it offers, how it works, and why automated trading bots like ALPHARAPID are built on top of it.",
    category: "Guide",
    readTime: "7 min read",
    date: "April 15, 2026",
    featured: true,
  },
  {
    slug: "how-tradingview-webhooks-work",
    title: "How TradingView Webhooks Power Automated Crypto Trading",
    excerpt: "TradingView alerts can trigger real trades automatically. We explain how webhook-based automation works, how ALPHARAPID receives signals, and how your strategy becomes live trades in milliseconds.",
    category: "Education",
    readTime: "5 min read",
    date: "April 10, 2026",
    featured: true,
  },
  {
    slug: "api-key-security-best-practices",
    title: "API Key Security: Best Practices for Delta Exchange Traders",
    excerpt: "Your API key is the key to your funds. Learn the essential security practices — IP whitelisting, permission scoping, and why you should never enable withdrawal permissions on a trading key.",
    category: "Security",
    readTime: "4 min read",
    date: "April 5, 2026",
  },
  {
    slug: "automated-vs-manual-crypto-trading",
    title: "Automated vs Manual Crypto Trading: Which Is Right for You?",
    excerpt: "Manual trading requires constant attention and emotional control. Automated trading removes human error and executes 24/7. We compare both approaches for Indian crypto traders on Delta Exchange.",
    category: "Strategy",
    readTime: "6 min read",
    date: "March 28, 2026",
  },
  {
    slug: "understanding-crypto-derivatives",
    title: "Understanding Crypto Derivatives: Futures and Perpetuals Explained",
    excerpt: "Futures contracts and perpetual swaps are powerful instruments that allow you to profit in both bull and bear markets. Here's a beginner-friendly breakdown for Delta Exchange traders.",
    category: "Education",
    readTime: "8 min read",
    date: "March 20, 2026",
  },
  {
    slug: "risk-management-in-automated-trading",
    title: "Risk Management in Automated Crypto Trading",
    excerpt: "Even the best strategy can blow up without proper risk management. Learn about position sizing, stop losses, and how ALPHARAPID's trade multiplier and quantity settings protect your capital.",
    category: "Strategy",
    readTime: "5 min read",
    date: "March 12, 2026",
  },
];

const CATEGORIES = ["All", "Guide", "Education", "Security", "Strategy"];

const CATEGORY_COLORS: Record<string, string> = {
  Guide:     "bg-blue-500/15 text-blue-400 border-blue-500/20",
  Education: "bg-purple-500/15 text-purple-400 border-purple-500/20",
  Security:  "bg-red-500/15 text-red-400 border-red-500/20",
  Strategy:  "bg-amber-500/15 text-amber-400 border-amber-500/20",
};

function PostContent({ slug }: { slug: string }) {
  const post = POSTS.find(p => p.slug === slug);
  if (!post) return null;

  return (
    <PublicLayout>
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
            ← Back to Blog
          </Link>
          <div className="flex items-center gap-2 mb-4">
            <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${CATEGORY_COLORS[post.category] ?? ""}`}>
              {post.category}
            </span>
            <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" />{post.readTime}</span>
            <span className="text-xs text-muted-foreground">{post.date}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-6 leading-tight">{post.title}</h1>
          <div className="prose prose-invert prose-sm max-w-none">
            <p className="text-muted-foreground text-lg leading-relaxed mb-6">{post.excerpt}</p>
            <div className="p-6 rounded-xl border border-border bg-card text-center">
              <p className="text-sm text-muted-foreground mb-4">Full article coming soon. Subscribe to get notified when new content is published.</p>
              <Link href="/register" className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium rounded-lg transition-colors">
                Create Account <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export default function BlogPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const filtered = POSTS.filter(p => {
    const matchesCategory = category === "All" || p.category === category;
    const matchesSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.excerpt.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const featured = POSTS.filter(p => p.featured);
  const rest = filtered.filter(p => !p.featured || category !== "All" || search);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="py-20 px-4 sm:px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-2xl mx-auto relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary font-medium mb-5">
            <BookOpen className="w-3.5 h-3.5" />
            Blog & Resources
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-4 tracking-tight">
            Learn <span className="text-primary">Crypto Trading</span>
          </h1>
          <p className="text-muted-foreground text-lg">
            Guides, tutorials, and insights to help you trade smarter on Delta Exchange India.
          </p>
        </div>
      </section>

      <section className="pb-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto space-y-10">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search articles..."
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-card border border-border rounded-lg p-1 flex-wrap">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    category === cat
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Featured posts */}
          {!search && category === "All" && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Featured</p>
              <div className="grid md:grid-cols-2 gap-4">
                {featured.map(post => (
                  <Link key={post.slug} href={`/blog/${post.slug}`} className="group block border border-border bg-card hover:border-primary/40 rounded-2xl p-6 transition-colors">
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${CATEGORY_COLORS[post.category] ?? ""}`}>
                        {post.category}
                      </span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />{post.readTime}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-foreground mb-2 leading-snug group-hover:text-primary transition-colors">{post.title}</h2>
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-3 leading-relaxed">{post.excerpt}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">{post.date}</span>
                      <span className="text-xs text-primary flex items-center gap-1 group-hover:gap-2 transition-all">
                        Read <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* All posts */}
          {filtered.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground">No articles found. Try a different search or category.</p>
            </div>
          ) : (
            <div>
              {(!search && category === "All") && <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">All Articles</p>}
              <div className="space-y-3">
                {(search || category !== "All" ? filtered : rest).map(post => (
                  <Link key={post.slug} href={`/blog/${post.slug}`} className="group flex gap-5 p-4 border border-border bg-card hover:border-primary/40 rounded-xl transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${CATEGORY_COLORS[post.category] ?? ""}`}>
                          {post.category}
                        </span>
                        <span className="text-xs text-muted-foreground">{post.date}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" />{post.readTime}</span>
                      </div>
                      <h2 className="text-sm font-bold text-foreground mb-1 group-hover:text-primary transition-colors leading-snug">{post.title}</h2>
                      <p className="text-xs text-muted-foreground line-clamp-1">{post.excerpt}</p>
                    </div>
                    <div className="flex items-center shrink-0">
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
