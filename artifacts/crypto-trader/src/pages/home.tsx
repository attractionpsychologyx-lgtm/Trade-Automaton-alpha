import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState } from "react";
import { PublicLayout } from "@/components/layout/public-layout";
import {
  Zap, Shield, ArrowRight, CheckCircle2, Key, Bot,
  ChevronDown, IndianRupee, DollarSign, TrendingUp, TrendingDown,
  Users, Target, Activity, ExternalLink, Star, Quote,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PublicStrategy {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  tradingPair: string | null;
  binanceSymbol: string | null;
  baseAsset: string | null;
  timeframe: string | null;
  subscriberCount: number;
  totalTrades: number;
  closedTrades: number;
  winRate: number;
  totalPnl: number;
}

interface ApiPlan {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  priceMonthly: number;
  priceInr: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
}

const STEPS = [
  { icon: Key, title: "Connect exchange", desc: "Add a trade-only API key in 2 minutes." },
  { icon: Zap, title: "Pick a plan", desc: "Subscribe by card, UPI or crypto." },
  { icon: Bot, title: "Turn it on", desc: "Automation runs 24/7 in the background." },
];

const FEATURES = [
  { title: "Works with every major exchange", desc: "Binance, Bybit, OKX, Kraken, Coinbase, Delta, MEXC, KuCoin and more." },
  { title: "100% non-custodial", desc: "Your funds stay on your exchange. We have zero withdrawal access." },
  { title: "Bank-grade security", desc: "AES-256 encrypted API keys with IP whitelisting." },
  { title: "Real-time monitoring", desc: "Live trades, P&L and portfolio analytics in one dashboard." },
];

const FAQS = [
  { q: "What is ALPHARAPID?", a: "A monthly Software-as-a-Service (SaaS) subscription that automates trade-execution tasks on the third-party exchange you already use. We are a software vendor — not a broker, exchange, fund manager, or investment advisor." },
  { q: "Are you an exchange or broker?", a: "No. ALPHARAPID is automation software only. All orders are placed on your own account at a third-party exchange (Delta Exchange, Binance, etc.) using API keys you control." },
  { q: "Do you hold or manage my funds?", a: "No. We are non-custodial — your funds never leave your exchange wallet. API keys are restricted to Read + Trade permissions; we cannot withdraw funds." },
  { q: "Do you guarantee profit or returns?", a: "No. ALPHARAPID does not guarantee any profit, return, or trading outcome. Crypto trading involves substantial risk and you may lose part or all of your capital. Past performance of any algorithm is not a reliable indicator of future results." },
  { q: "Is this financial or investment advice?", a: "No. Nothing on this platform constitutes financial, investment, tax, or legal advice. The software is provided for educational and automation purposes only." },
  { q: "Can I cancel anytime?", a: "Yes. Cancel from your dashboard at any time. Your settings and history are preserved if you ever return." },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 sm:px-5 py-3.5 text-left hover:bg-white/3 transition-colors"
      >
        <span className="text-sm font-semibold text-foreground pr-4">{q}</span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-4 sm:px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border bg-card/50">
          <p className="pt-3">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  const [currency, setCurrency] = useState<"inr" | "usd">("inr");

  const { data: plans = [] } = useQuery<ApiPlan[]>({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await fetch("/api/plans");
      if (!res.ok) throw new Error("Failed to load plans");
      return res.json() as Promise<ApiPlan[]>;
    },
    staleTime: 300_000,
  });

  // Live strategy directory used by the "Live strategies" preview section.
  // Only the first 3 are shown here; the full list lives at /our-strategies.
  const { data: strategies = [] } = useQuery<PublicStrategy[]>({
    queryKey: ["public-strategies"],
    queryFn: async () => {
      const res = await fetch("/api/public/strategies");
      if (!res.ok) throw new Error("Failed to load strategies");
      return res.json() as Promise<PublicStrategy[]>;
    },
    staleTime: 60_000,
  });
  const previewStrategies = strategies.slice(0, 3);

  const activePlans = plans.filter(p => p.isActive);

  // Live trades ticker — anonymized recent closes across all users.
  const { data: recentTrades = [] } = useQuery<Array<{
    id: number; symbol: string; side: string; pnlPercent: number | null; exchange: string; closedAt: string;
  }>>({
    queryKey: ["public-recent-trades"],
    queryFn: async () => {
      const res = await fetch("/api/public/recent-trades");
      if (!res.ok) return [];
      const j = await res.json();
      return Array.isArray(j) ? j : (j?.trades ?? []);
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  // Real customer testimonials — admin-managed.
  const { data: testimonials = [] } = useQuery<Array<{
    id: number; name: string; location: string | null; avatarUrl: string | null;
    message: string; rating: number; profitAmount: string | null;
  }>>({
    queryKey: ["public-testimonials"],
    queryFn: async () => {
      const res = await fetch("/api/public/testimonials");
      if (!res.ok) return [];
      const j = await res.json();
      return Array.isArray(j) ? j : (j?.testimonials ?? []);
    },
    staleTime: 300_000,
  });

  // Admin-managed FAQs (with hardcoded fallback for empty DB).
  const { data: dynamicFaqs = [] } = useQuery<Array<{ id: number; question: string; answer: string }>>({
    queryKey: ["public-faqs-home"],
    queryFn: async () => {
      const res = await fetch("/api/public/faqs");
      if (!res.ok) return [];
      const j = await res.json();
      return Array.isArray(j) ? j : (j?.faqs ?? []);
    },
    staleTime: 300_000,
  });
  const faqsToShow = dynamicFaqs.length > 0
    ? dynamicFaqs.slice(0, 6).map(f => ({ q: f.question, a: f.answer }))
    : FAQS;

  return (
    <PublicLayout>
      {/* ── HERO ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[100px]" />
        </div>

        <div className="max-w-3xl mx-auto text-center relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-[11px] sm:text-xs text-primary font-medium mb-6 sm:mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            Crypto trading on autopilot
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-foreground mb-5 sm:mb-6 leading-[1.1] tracking-tight">
            Automate your crypto trading<br />
            <span className="text-primary">with smart tools.</span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto mb-8 sm:mb-10 leading-relaxed">
            Connect your exchange, pick a strategy, and let ALPHARAPID handle trade execution for you — 24/7.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto sm:max-w-none">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-xl shadow-primary/30">
              Get started free <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#pricing"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 text-base font-medium rounded-xl transition-colors"
            >
              See pricing
            </a>
          </div>
        </div>
      </section>

      {/* ── LIVE TRADES TICKER ───────────────────────────── */}
      {recentTrades.length > 0 && (
        <section className="px-4 sm:px-6 -mt-4 mb-2">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center gap-2 mb-2 px-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-400" />
              </span>
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Live trades</span>
            </div>
            <div className="overflow-hidden border border-border rounded-xl bg-card/40 backdrop-blur">
              <div className="flex animate-marquee whitespace-nowrap py-2.5">
                {[...recentTrades, ...recentTrades].map((t, i) => {
                  const pct = t.pnlPercent != null ? Number(t.pnlPercent) : null;
                  const positive = (pct ?? 0) >= 0;
                  return (
                    <div key={`${t.id}-${i}`} className="inline-flex items-center gap-2 px-5 text-xs text-muted-foreground border-r border-border/50 shrink-0">
                      <span className="font-mono font-semibold text-foreground">{t.symbol}</span>
                      <span className={cn("uppercase text-[10px] font-bold px-1.5 py-0.5 rounded", t.side === "buy" ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400")}>{t.side}</span>
                      {pct != null && Number.isFinite(pct) && (
                        <span className={cn("font-mono font-semibold flex items-center gap-0.5", positive ? "text-green-400" : "text-red-400")}>
                          {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {positive ? "+" : ""}{pct.toFixed(2)}%
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground/70">{t.exchange === "binance_futures" ? "Binance" : "Delta"}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── SAAS POSITIONING / COMPLIANCE BANNER ─────────── */}
      <section className="px-4 sm:px-6 mt-6 mb-2">
        <div className="max-w-4xl mx-auto border border-border bg-card/60 rounded-2xl p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-2 text-sm leading-relaxed">
              <p className="text-foreground font-semibold">
                ALPHARAPID is a Software-as-a-Service (SaaS) automation platform.
              </p>
              <p className="text-muted-foreground">
                We are a <strong className="text-foreground">software vendor only</strong> — not a broker, exchange, fund manager,
                or investment advisor. We do <strong className="text-foreground">not</strong> provide financial, investment, or tax advice.
                We do <strong className="text-foreground">not</strong> hold user funds; all trades are executed on your own account
                at a third-party exchange via API keys you control.
              </p>
              <p className="text-xs text-muted-foreground/80">
                Trading involves substantial risk. ALPHARAPID does not guarantee profits, returns, or any specific trading outcome.
                Users are fully responsible for their own trading decisions. For educational and automation purposes only.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 border-t border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-10 sm:mb-12">
            Up and running in 3 steps
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="flex sm:flex-col items-start sm:items-center sm:text-center gap-4 sm:gap-0">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center sm:mb-4 relative shrink-0">
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    <span className="absolute -top-1.5 -right-1.5 text-[10px] font-bold bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center">
                      {i + 1}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground mb-1">{step.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── LIVE STRATEGIES PREVIEW ──────────────────────── */}
      {previewStrategies.length > 0 && (
        <section className="py-14 sm:py-20 px-4 sm:px-6 border-t border-border">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-end justify-between gap-4 mb-8 sm:mb-10 flex-wrap">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-[10px] sm:text-xs text-primary font-medium mb-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  Live performance
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                  Strategies trading right now
                </h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-md">
                  Real numbers from the algorithms that will run on your account.
                </p>
              </div>
              <Link
                href="/our-strategies"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              >
                View all strategies <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
              {previewStrategies.map((s) => {
                const positive = s.totalPnl >= 0;
                const symbol = s.tradingPair || s.binanceSymbol || (s.baseAsset ? `${s.baseAsset}USDT` : "—");
                const subsLabel = s.subscriberCount >= 1000
                  ? `${(s.subscriberCount / 1000).toFixed(s.subscriberCount >= 10000 ? 0 : 1)}k`
                  : `${s.subscriberCount}`;
                return (
                  <div key={s.id} className="border border-border bg-card rounded-2xl p-5 hover:border-primary/40 transition-colors flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-[11px] font-mono text-muted-foreground">{symbol}{s.timeframe ? ` · ${s.timeframe}` : ""}</p>
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20">
                        <Users className="w-2.5 h-2.5 text-primary" />
                        <span className="text-[10px] font-bold text-primary">{subsLabel}</span>
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-foreground mb-3 leading-tight">{s.name}</h3>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      <div>
                        <p className="text-[9px] uppercase text-muted-foreground/70 font-medium tracking-wider">P&amp;L</p>
                        <p className={cn("text-sm font-bold tabular-nums flex items-center gap-0.5", positive ? "text-green-400" : "text-red-400")}>
                          {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {(s.totalPnl >= 0 ? "+" : "") + (Math.abs(s.totalPnl) >= 1000 ? s.totalPnl.toFixed(0) : s.totalPnl.toFixed(2))}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] uppercase text-muted-foreground/70 font-medium tracking-wider">Win</p>
                        <p className="text-sm font-bold text-foreground tabular-nums flex items-center gap-0.5">
                          <Target className="w-3 h-3 text-muted-foreground" />
                          {s.closedTrades > 0 ? `${s.winRate.toFixed(0)}%` : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] uppercase text-muted-foreground/70 font-medium tracking-wider">Trades</p>
                        <p className="text-sm font-bold text-foreground tabular-nums flex items-center gap-0.5">
                          <Activity className="w-3 h-3 text-muted-foreground" />
                          {s.totalTrades}
                        </p>
                      </div>
                    </div>

                    <Link href={`/strategies/${encodeURIComponent(s.slug)}/preview`} className="mt-auto text-xs text-primary hover:underline inline-flex items-center gap-1">
                      View performance <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── HOW TO CONNECT ───────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 border-t border-border bg-card/30">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 tracking-tight">How to connect your exchange</h2>
            <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
              Pick your exchange and follow our step-by-step guide. Most users finish in under 5 minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 max-w-3xl mx-auto">
            {[
              {
                href: "/how-to-connect-delta",
                name: "Delta Exchange",
                tagline: "India & Global · USD-M Perpetuals",
                steps: ["Create API key with Trading permission", "Whitelist our server IPs", "Paste keys & verify"],
              },
              {
                href: "/how-to-connect-binance",
                name: "Binance USD-M Futures",
                tagline: "Global · USDT-margined Futures",
                steps: ["Activate Futures + create API key", "Whitelist our server IPs", "Enable Reading + Futures only"],
              },
            ].map((ex) => (
              <Link
                key={ex.name}
                href={ex.href}
                className="group border border-border hover:border-primary/40 bg-card rounded-2xl p-5 sm:p-6 transition-colors flex flex-col"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center">
                    <Key className="w-5 h-5 text-primary" />
                  </div>
                  <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </div>
                <h3 className="text-base font-bold text-foreground mb-1">{ex.name}</h3>
                <p className="text-xs text-muted-foreground mb-4">{ex.tagline}</p>
                <ol className="space-y-1.5 mb-4 flex-1">
                  {ex.steps.map((s, i) => (
                    <li key={s} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <span className="w-4 h-4 rounded-full bg-primary/15 text-primary text-[9px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
                <span className="text-xs font-semibold text-primary inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                  Read full guide <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-8 max-w-3xl mx-auto flex items-start gap-3 p-4 rounded-xl bg-primary/5 border border-primary/15">
            <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">100% non-custodial.</strong> Your funds never leave your exchange. We only need <strong>Read</strong> + <strong>Trade</strong> permissions — never <strong>Withdraw</strong>. All keys are encrypted with AES-256 and locked to our server IPs.
            </p>
          </div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-10 sm:mb-12">
            Why ALPHARAPID
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {FEATURES.map(f => (
              <div key={f.title} className="flex gap-3 sm:gap-4 border border-border bg-card rounded-2xl p-4 sm:p-5">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm sm:text-base font-bold text-foreground mb-1">{f.title}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6" id="pricing">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">Simple pricing</h2>
            <p className="text-sm sm:text-base text-muted-foreground">No hidden fees. Cancel anytime.</p>
            <div className="inline-flex items-center gap-1 mt-5 bg-background border border-border rounded-lg p-1">
              <button
                onClick={() => setCurrency("inr")}
                className={cn("flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-md transition-colors", currency === "inr" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <IndianRupee className="w-3 h-3" /> INR
              </button>
              <button
                onClick={() => setCurrency("usd")}
                className={cn("flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-md transition-colors", currency === "usd" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <DollarSign className="w-3 h-3" /> USD
              </button>
            </div>
          </div>

          {activePlans.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
              {["Basic", "Pro", "Enterprise"].map((name, i) => (
                <div key={name} className={cn("border rounded-2xl p-5 bg-card animate-pulse", i === 1 ? "border-primary/30" : "border-border")}>
                  <div className="h-4 bg-muted/40 rounded w-16 mb-4" />
                  <div className="h-8 bg-muted/40 rounded w-24 mb-2" />
                  <div className="h-3 bg-muted/30 rounded w-32 mb-6" />
                  {[1, 2, 3, 4].map(j => <div key={j} className="h-3 bg-muted/20 rounded mb-2" />)}
                </div>
              ))}
            </div>
          ) : (
            <div className={cn(
              "grid gap-4 sm:gap-5",
              activePlans.length === 1 ? "max-w-xs mx-auto" :
                activePlans.length === 2 ? "grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto" :
                  "grid-cols-1 sm:grid-cols-3"
            )}>
              {activePlans.map((plan, i) => {
                const isPopular = i === 1 || activePlans.length === 1;
                const price = currency === "inr" ? `₹${plan.priceInr.toLocaleString()}` : `$${plan.priceMonthly}`;
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "relative border rounded-2xl p-5 sm:p-6 flex flex-col",
                      isPopular ? "border-primary/50 bg-primary/5 shadow-lg shadow-primary/10" : "border-border bg-card"
                    )}
                  >
                    {isPopular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="text-[10px] font-bold bg-primary text-primary-foreground px-3 py-1 rounded-full">POPULAR</span>
                      </div>
                    )}
                    <div className="mb-5">
                      <p className="text-sm font-bold text-foreground mb-2">{plan.name}</p>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold text-foreground">{price}</span>
                        <span className="text-sm text-muted-foreground">/ {plan.durationDays}d</span>
                      </div>
                      {plan.description && <p className="text-xs text-muted-foreground mt-2">{plan.description}</p>}
                    </div>
                    <ul className="space-y-2.5 flex-1 mb-6">
                      {plan.features.map((f, fi) => (
                        <li key={fi} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                          <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/register"
                      className={cn(
                        "block text-center py-2.5 rounded-xl text-sm font-semibold transition-colors",
                        isPopular
                          ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                          : "border border-border hover:border-primary/50 text-foreground hover:bg-primary/5"
                      )}
                    >
                      Get started
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── TESTIMONIALS ─────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section className="py-14 sm:py-20 px-4 sm:px-6 border-t border-border">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
                Loved by traders worldwide
              </h2>
              <p className="text-sm text-muted-foreground">Real reviews from real ALPHARAPID users.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {testimonials.slice(0, 6).map(t => {
                const profit = t.profitAmount != null ? Number(t.profitAmount) : null;
                return (
                  <div key={t.id} className="bg-card border border-border rounded-xl p-5 flex flex-col">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: t.rating }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      {profit != null && Number.isFinite(profit) && profit > 0 && (
                        <span className="text-[11px] font-mono font-semibold text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded">
                          +${profit.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <Quote className="w-5 h-5 text-primary/40 mb-2" />
                    <p className="text-sm text-muted-foreground leading-relaxed flex-1">{t.message}</p>
                    <div className="flex items-center gap-3 mt-4 pt-4 border-t border-border">
                      {t.avatarUrl ? (
                        <img src={t.avatarUrl} alt={t.name} className="w-9 h-9 rounded-full object-cover bg-muted" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-semibold text-sm">
                          {t.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{t.name}</p>
                        {t.location && <p className="text-xs text-muted-foreground truncate">{t.location}</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── FAQ ──────────────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-8 sm:mb-10">
            Frequently asked
          </h2>
          <div className="space-y-3">
            {faqsToShow.map(faq => <FaqItem key={faq.q} q={faq.q} a={faq.a} />)}
          </div>
          <p className="text-center text-sm text-muted-foreground mt-8">
            See all answers on our <Link href="/faq" className="text-primary hover:underline">FAQ page</Link>
            {" "}or <Link href="/contact" className="text-primary hover:underline">contact us</Link>.
          </p>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────── */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[400px] h-[250px] rounded-full bg-primary/10 blur-[100px]" />
        </div>
        <div className="max-w-xl mx-auto text-center relative">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground mb-4 tracking-tight">
            Start trading on autopilot.
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg mb-7">
            Free account. Cancel anytime. Your funds never leave your exchange.
          </p>
          <Link href="/register" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-xl shadow-primary/30">
            Create free account <ArrowRight className="w-5 h-5" />
          </Link>
          <p className="text-xs text-muted-foreground/70 mt-5 flex items-center justify-center gap-1.5">
            <Shield className="w-3 h-3" /> Non-custodial · AES-256 encrypted
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
