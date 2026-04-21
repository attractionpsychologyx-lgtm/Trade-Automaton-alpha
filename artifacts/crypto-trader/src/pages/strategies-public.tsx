import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { PublicLayout } from "@/components/layout/public-layout";
import {
  TrendingUp, TrendingDown, Users, Zap, ArrowRight,
  Activity, Target, Clock, BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * PUBLIC strategies overview page (`/our-strategies`).
 *
 * Anyone can see what strategies ALPHARAPID offers, their headline
 * performance metrics, and the (boosted, deterministic) subscriber count
 * for social proof. Powered by `GET /api/public/strategies`.
 */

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
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnl: number;
}

const fmtPnl = (n: number) => {
  const sign = n >= 0 ? "+" : "";
  if (Math.abs(n) >= 1000) return `${sign}${n.toFixed(0)}`;
  return `${sign}${n.toFixed(2)}`;
};

const fmtSubs = (n: number) => {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return n.toString();
};

function StrategyCard({ s }: { s: PublicStrategy }) {
  const positivePnl = s.totalPnl >= 0;
  const symbol = s.tradingPair || s.binanceSymbol || (s.baseAsset ? `${s.baseAsset}USDT` : "—");

  return (
    <div className="border border-border bg-card rounded-2xl p-5 sm:p-6 flex flex-col hover:border-primary/40 transition-colors">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-mono text-muted-foreground mb-1">{symbol}{s.timeframe ? ` · ${s.timeframe}` : ""}</p>
          <h3 className="text-lg font-bold text-foreground leading-tight">{s.name}</h3>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 shrink-0">
          <Users className="w-3 h-3 text-primary" />
          <span className="text-xs font-bold text-primary">{fmtSubs(s.subscriberCount)}</span>
        </div>
      </div>

      {s.description && (
        <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-2">{s.description}</p>
      )}

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="rounded-lg bg-background border border-border p-2.5">
          <p className="text-[10px] uppercase text-muted-foreground/70 font-medium tracking-wider mb-0.5">Total P&amp;L</p>
          <p className={cn("text-sm font-bold tabular-nums flex items-center gap-1", positivePnl ? "text-green-400" : "text-red-400")}>
            {positivePnl ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {fmtPnl(s.totalPnl)}
          </p>
        </div>
        <div className="rounded-lg bg-background border border-border p-2.5">
          <p className="text-[10px] uppercase text-muted-foreground/70 font-medium tracking-wider mb-0.5">Win rate</p>
          <p className="text-sm font-bold text-foreground tabular-nums flex items-center gap-1">
            <Target className="w-3 h-3 text-muted-foreground" />
            {s.closedTrades > 0 ? `${s.winRate.toFixed(1)}%` : "—"}
          </p>
        </div>
        <div className="rounded-lg bg-background border border-border p-2.5">
          <p className="text-[10px] uppercase text-muted-foreground/70 font-medium tracking-wider mb-0.5">Trades</p>
          <p className="text-sm font-bold text-foreground tabular-nums flex items-center gap-1">
            <Activity className="w-3 h-3 text-muted-foreground" />
            {s.totalTrades}
          </p>
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2">
        <Link
          href={`/strategies/${encodeURIComponent(s.slug)}/preview`}
          className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-3 py-2.5 rounded-lg border border-border hover:border-primary/40 text-foreground transition-colors"
        >
          View performance
        </Link>
        <Link
          href="/register"
          className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-3 py-2.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 transition-colors"
        >
          Subscribe <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export default function PublicStrategiesPage() {
  const { data: strategies = [], isLoading } = useQuery<PublicStrategy[]>({
    queryKey: ["public-strategies"],
    queryFn: async () => {
      const res = await fetch("/api/public/strategies");
      if (!res.ok) throw new Error("Failed to load strategies");
      return res.json() as Promise<PublicStrategy[]>;
    },
    staleTime: 60_000,
  });

  const totalSubs = strategies.reduce((acc, s) => acc + s.subscriberCount, 0);
  const totalTrades = strategies.reduce((acc, s) => acc + s.totalTrades, 0);
  const aggregatePnl = strategies.reduce((acc, s) => acc + s.totalPnl, 0);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-3xl mx-auto relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary font-medium mb-5">
            <Zap className="w-3.5 h-3.5" />
            Live strategy performance
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-foreground mb-4 tracking-tight">
            Our <span className="text-primary">trading strategies</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg max-w-xl mx-auto">
            Real performance from the same algorithms that will run on your account. Pick one, connect your exchange, and let it trade for you 24/7.
          </p>
        </div>
      </section>

      {/* Aggregate stat strip */}
      {strategies.length > 0 && (
        <section className="px-4 sm:px-6 mb-10">
          <div className="max-w-4xl mx-auto grid grid-cols-3 gap-3 sm:gap-4">
            <div className="border border-border rounded-xl p-4 sm:p-5 bg-card text-center">
              <Users className="w-4 h-4 text-primary mx-auto mb-1.5" />
              <p className="text-xl sm:text-2xl font-extrabold text-foreground tabular-nums">{fmtSubs(totalSubs)}</p>
              <p className="text-[11px] sm:text-xs text-muted-foreground mt-1">Active subscribers</p>
            </div>
            <div className="border border-border rounded-xl p-4 sm:p-5 bg-card text-center">
              <Activity className="w-4 h-4 text-primary mx-auto mb-1.5" />
              <p className="text-xl sm:text-2xl font-extrabold text-foreground tabular-nums">{totalTrades.toLocaleString()}</p>
              <p className="text-[11px] sm:text-xs text-muted-foreground mt-1">Trades executed</p>
            </div>
            <div className="border border-border rounded-xl p-4 sm:p-5 bg-card text-center">
              <BarChart3 className="w-4 h-4 text-primary mx-auto mb-1.5" />
              <p className={cn("text-xl sm:text-2xl font-extrabold tabular-nums", aggregatePnl >= 0 ? "text-green-400" : "text-red-400")}>
                {fmtPnl(aggregatePnl)}
              </p>
              <p className="text-[11px] sm:text-xs text-muted-foreground mt-1">Aggregate P&amp;L</p>
            </div>
          </div>
        </section>
      )}

      {/* Strategies grid */}
      <section className="pb-16 sm:pb-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="border border-border rounded-2xl p-6 bg-card animate-pulse h-56" />
              ))}
            </div>
          ) : strategies.length === 0 ? (
            <div className="border border-border rounded-2xl p-10 text-center bg-card">
              <Clock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-base font-semibold text-foreground mb-1">No strategies live yet</p>
              <p className="text-sm text-muted-foreground">New strategies are added regularly — check back soon.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {strategies.map(s => <StrategyCard key={s.id} s={s} />)}
            </div>
          )}
        </div>
      </section>

      {/* Disclaimer + CTA */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 border-t border-border bg-card/30">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 tracking-tight">
            Ready to put a strategy to work?
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground mb-6">
            Sign up free, connect your exchange, and pick a strategy in under 5 minutes.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-lg shadow-primary/30"
          >
            Get started free <ArrowRight className="w-4 h-4" />
          </Link>
          <p className="text-[11px] text-muted-foreground/70 mt-5 leading-relaxed">
            Performance figures reflect closed trades from connected accounts. Past performance is not a guarantee of future results. Crypto trading involves substantial risk — only trade with capital you can afford to lose.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
