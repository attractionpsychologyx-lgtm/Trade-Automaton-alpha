import { useState } from "react";
import { PublicLayout } from "@/components/layout/public-layout";
import { Link } from "wouter";
import { BookOpen, Clock, ArrowRight, Search } from "lucide-react";

interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  date: string;
  featured?: boolean;
  content?: React.ReactNode;
}

const DeltaExchangeGuide = (
  <>
    <p>
      Connecting your Delta Exchange India account to ALPHARAPID takes about
      5 minutes. Once connected, our system can place trades on your behalf
      based on the owner's TradingView strategies — fully automatically, 24/7.
    </p>
    <p>
      In this guide we'll walk through every step, from creating your Delta
      Exchange account to pasting your API keys into ALPHARAPID. No coding
      required.
    </p>

    <h2>Step 1 — Create your Delta Exchange India account</h2>
    <p>
      Go to <a href="https://www.delta.exchange/app/signup" target="_blank" rel="noopener noreferrer">delta.exchange</a> and
      sign up with your email and mobile number. You'll need to complete KYC
      using your PAN and Aadhaar — this usually takes a few minutes and is
      required by Indian regulations.
    </p>
    <p>
      Once your KYC is approved, deposit funds in INR (UPI / IMPS / NEFT) or
      USDT to your Delta Exchange wallet. Even a small amount is fine to start.
    </p>

    <h2>Step 2 — Open the API Keys page</h2>
    <p>
      After logging into Delta Exchange, click your profile icon in the top
      right and go to <strong>Account → API Keys</strong>. You'll see a button
      labeled <strong>"Create New API Key"</strong> — click it.
    </p>

    <h2>Step 3 — Configure permissions</h2>
    <p>
      This is the most important step. Set the following:
    </p>
    <ul>
      <li><strong>Name:</strong> Anything you like, e.g. <em>ALPHARAPID</em></li>
      <li><strong>Read Data:</strong> Enabled</li>
      <li><strong>Trading:</strong> Enabled</li>
      <li><strong>Withdrawal:</strong> <span className="text-red-400 font-semibold">DISABLED</span> — never enable this for a trading bot</li>
    </ul>
    <p>
      Disabling withdrawal permissions means even if your API key were ever
      compromised, no one could move funds out of your account.
    </p>

    <h2>Step 4 — Whitelist ALPHARAPID's server IP</h2>
    <p>
      Delta Exchange requires you to whitelist the IP address that will be
      sending trade requests. This is what makes our setup secure: only
      requests from our server can use your key.
    </p>
    <p>
      You can find the current ALPHARAPID server IP on your{" "}
      <Link href="/how-to-connect" className="text-primary hover:underline">
        How to Connect
      </Link>{" "}
      page after logging in. Copy it and paste it into Delta's IP whitelist
      field.
    </p>

    <h2>Step 5 — Save and copy your keys</h2>
    <p>
      Click <strong>"Create API Key"</strong>. Delta will show you two values:
    </p>
    <ul>
      <li><strong>API Key</strong> — a long alphanumeric string</li>
      <li><strong>API Secret</strong> — shown <em>only once</em>, copy it immediately</li>
    </ul>
    <p>
      Save the secret somewhere safe (a password manager is ideal). If you
      lose it, you'll need to delete this key and create a new one.
    </p>

    <h2>Step 6 — Add the keys to ALPHARAPID</h2>
    <p>
      Log into ALPHARAPID and go to <strong>API Keys</strong> in the sidebar.
      Paste your Delta API Key and API Secret into the form and click
      <strong> Save</strong>. Our system encrypts both values with AES-256
      before storing them — even our database admins cannot read your secret.
    </p>
    <p>
      That's it! Once connected, subscribe to a plan, then activate the
      strategies you want from the <strong>Subscription</strong> page.
      Trades will start flowing automatically as soon as TradingView signals fire.
    </p>

    <h2>Common issues</h2>
    <p><strong>"Invalid API key" error:</strong> Double-check that you copied the full key with no extra spaces. Also confirm the key isn't disabled in Delta's dashboard.</p>
    <p><strong>"IP not allowed":</strong> The server IP changed or wasn't pasted correctly. Re-check the IP shown on the How to Connect page and update Delta's whitelist.</p>
    <p><strong>Trades not executing:</strong> Make sure your Delta wallet has enough margin and that the trading pair the strategy uses is supported on Delta India.</p>

    <h2>You're ready to trade automatically</h2>
    <p>
      Connecting Delta Exchange India to ALPHARAPID is a one-time setup. Once
      done, you can sit back and let proven strategies trade for you 24/7.
      If you get stuck at any step, our support team is one email away — visit
      our <Link href="/contact" className="text-primary hover:underline">Contact</Link> page.
    </p>
  </>
);

const POSTS: BlogPost[] = [
  {
    slug: "how-to-connect-delta-exchange",
    title: "How to Connect Delta Exchange India to ALPHARAPID — Step by Step",
    excerpt: "A simple, beginner-friendly walkthrough on creating API keys on Delta Exchange India and connecting them safely to ALPHARAPID for automated trading.",
    category: "Guide",
    readTime: "6 min read",
    date: "April 18, 2026",
    featured: true,
    content: DeltaExchangeGuide,
  },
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

export function BlogPostPage({ slug }: { slug: string }) {
  const post = POSTS.find(p => p.slug === slug);

  if (!post) {
    return (
      <PublicLayout>
        <section className="py-24 px-4 text-center">
          <p className="text-muted-foreground mb-6">Article not found.</p>
          <Link href="/blog" className="text-primary hover:underline text-sm">← Back to Blog</Link>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
            ← Back to Blog
          </Link>
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${CATEGORY_COLORS[post.category] ?? ""}`}>
              {post.category}
            </span>
            <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" />{post.readTime}</span>
            <span className="text-xs text-muted-foreground">{post.date}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4 leading-tight">{post.title}</h1>
          <p className="text-muted-foreground text-lg leading-relaxed mb-8">{post.excerpt}</p>

          {post.content ? (
            <article className="text-foreground leading-relaxed
              [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:mt-8 [&_h2]:mb-3
              [&_p]:text-sm [&_p]:text-muted-foreground [&_p]:mb-4 [&_p]:leading-relaxed
              [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ul]:mb-4 [&_ul]:text-sm [&_ul]:text-muted-foreground
              [&_li]:leading-relaxed
              [&_strong]:text-foreground [&_strong]:font-semibold
              [&_a]:text-primary [&_a]:hover:underline">
              {post.content}
            </article>
          ) : (
            <div className="p-6 rounded-xl border border-border bg-card text-center">
              <p className="text-sm text-muted-foreground mb-4">Full article coming soon. Sign up to get notified when new content is published.</p>
              <Link href="/register" className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium rounded-lg transition-colors">
                Create Account <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {post.content && (
            <div className="mt-12 p-6 rounded-xl border border-primary/20 bg-primary/5 text-center">
              <p className="text-sm text-foreground font-medium mb-1">Ready to start automated trading?</p>
              <p className="text-xs text-muted-foreground mb-4">Create your free ALPHARAPID account in under a minute.</p>
              <Link href="/register" className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium rounded-lg transition-colors">
                Get Started <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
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
