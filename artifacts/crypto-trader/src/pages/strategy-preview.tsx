import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { format } from "date-fns";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip as ReTooltip,
  ResponsiveContainer, CartesianGrid, ReferenceLine,
} from "recharts";
import {
  ArrowLeft, ArrowRight, TrendingUp, TrendingDown, Target, Activity,
  AlertTriangle, BarChart3, Zap,
} from "lucide-react";
import { PublicLayout } from "@/components/layout/public-layout";
import { cn } from "@/lib/utils";

/**
 * Public strategy preview page (`/strategies/:slug/preview`).
 *
 * Lets prospective users see a strategy's real performance, equity curve,
 * and recent closed trades BEFORE signing up — designed to improve
 * subscription conversion. Aggregate-only data, no per-user breakdown.
 *
 * Powered by:
 *   - GET /api/public/strategies/:slug/summary
 *   - GET /api/public/strategies/:slug/equity-curve
 *   - GET /api/public/strategies/:slug/trades
 */

interface SummaryResponse {
  scope: "all";
  source: "live" | "signals";
  strategy: {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    tradingPair: string | null;
    binanceSymbol: string | null;
    baseAsset: string | null;
    timeframe: string | null;
    isActive: boolean;
  };
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnl: number;
  averagePnl: number;
  bestTradePnl: number;
  worstTradePnl: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  overridden?: boolean;
}
interface EquityResponse {
  scope: "all";
  source: "live" | "signals";
  points: Array<{ t: string; pnl: number; cumulative: number }>;
}
interface TradeRow {
  id: string;
  symbol: string;
  side: "long" | "short";
  quantity: number;
  entryPrice: number;
  exitPrice: number | null;
  pnl: number | null;
  pnlPercent: number | null;
  entryAt: string;
  exitAt: string | null;
  exchange: string;
}
interface TradesResponse {
  scope: "all";
  source: "live" | "signals";
  trades: TradeRow[];
}

const fmtMoney = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(Math.abs(n) >= 1000 ? 0 : 2)}`;
const fmtPct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

function StatCard({
  label, value, hint, tone = "default", icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "good" | "bad";
  icon: typeof Activity;
}) {
  return (
    <div className="border border-border bg-card rounded-2xl p-4 sm:p-5">
      <div className="flex items-center gap-2 text-muted-foreground mb-1.5">
        <Icon className="w-3.5 h-3.5" />
        <p className="text-[11px] uppercase tracking-wider font-medium">{label}</p>
      </div>
      <p className={cn(
        "text-xl sm:text-2xl font-extrabold tabular-nums leading-none",
        tone === "good" && "text-green-400",
        tone === "bad" && "text-red-400",
        tone === "default" && "text-foreground",
      )}>
        {value}
      </p>
      {hint && <p className="text-[11px] text-muted-foreground mt-1.5">{hint}</p>}
    </div>
  );
}

export default function StrategyPreviewPage({ slug }: { slug: string }) {
  const summaryQ = useQuery<SummaryResponse>({
    queryKey: ["public-strategy-summary", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/strategies/${encodeURIComponent(slug)}/summary`);
      if (!res.ok) throw new Error(`Strategy not found`);
      return res.json();
    },
    staleTime: 60_000,
  });

  const equityQ = useQuery<EquityResponse>({
    queryKey: ["public-strategy-equity", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/strategies/${encodeURIComponent(slug)}/equity-curve`);
      if (!res.ok) throw new Error("Failed to load equity");
      return res.json();
    },
    enabled: !!summaryQ.data,
    staleTime: 60_000,
  });

  const tradesQ = useQuery<TradesResponse>({
    queryKey: ["public-strategy-trades", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/strategies/${encodeURIComponent(slug)}/trades?limit=30`);
      if (!res.ok) throw new Error("Failed to load trades");
      return res.json();
    },
    enabled: !!summaryQ.data,
    staleTime: 60_000,
  });

  if (summaryQ.isLoading) {
    return (
      <PublicLayout>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="border border-border rounded-2xl p-10 bg-card animate-pulse h-72" />
        </div>
      </PublicLayout>
    );
  }

  if (summaryQ.isError || !summaryQ.data) {
    return (
      <PublicLayout>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
          <AlertTriangle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Strategy not found</h1>
          <p className="text-sm text-muted-foreground mb-6">This strategy might not be active anymore.</p>
          <Link href="/our-strategies" className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold">
            <ArrowLeft className="w-4 h-4" /> Back to all strategies
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const s = summaryQ.data;
  const symbol = s.strategy.tradingPair || s.strategy.binanceSymbol || (s.strategy.baseAsset ? `${s.strategy.baseAsset}USDT` : "—");
  const positivePnl = s.totalPnl >= 0;
  const points = equityQ.data?.points ?? [];
  const trades = tradesQ.data?.trades ?? [];

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="border-b border-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <Link href="/our-strategies" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-5 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" /> All strategies
          </Link>
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-[11px] font-mono text-muted-foreground bg-muted/30 border border-border rounded px-2 py-0.5">{symbol}</span>
                {s.strategy.timeframe && (
                  <span className="text-[11px] font-mono text-muted-foreground bg-muted/30 border border-border rounded px-2 py-0.5">{s.strategy.timeframe}m</span>
                )}
                {s.source === "signals" && (
                  <span className="text-[11px] text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded-full px-2.5 py-0.5">
                    Based on signal prices
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight mb-2">{s.strategy.name}</h1>
              {s.strategy.description && (
                <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">{s.strategy.description}</p>
              )}
            </div>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-semibold shadow-lg shadow-primary/25 transition-colors shrink-0"
            >
              Subscribe <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Stat cards */}
      <section className="px-4 sm:px-6 py-8 sm:py-10">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <StatCard label="Total P&L" value={fmtMoney(s.totalPnl)} icon={positivePnl ? TrendingUp : TrendingDown} tone={positivePnl ? "good" : "bad"} hint={`${s.closedTrades} closed trades`} />
            <StatCard label="Win Rate" value={s.closedTrades > 0 ? `${s.winRate.toFixed(1)}%` : "—"} icon={Target} hint={`${s.winningTrades}W / ${s.losingTrades}L`} />
            <StatCard label="Total Trades" value={`${s.totalTrades}`} icon={Activity} hint={`${s.openTrades} open · ${s.closedTrades} closed`} />
            <StatCard label="Max Drawdown" value={fmtMoney(-Math.abs(s.maxDrawdown))} icon={BarChart3} tone={s.maxDrawdown > 0 ? "bad" : "default"} hint={s.maxDrawdownPercent ? fmtPct(-Math.abs(s.maxDrawdownPercent)) : undefined} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <StatCard label="Avg P&L / trade" value={fmtMoney(s.averagePnl)} icon={Zap} tone={s.averagePnl >= 0 ? "good" : "bad"} />
            <StatCard label="Best Trade" value={fmtMoney(s.bestTradePnl)} icon={TrendingUp} tone="good" />
            <StatCard label="Worst Trade" value={fmtMoney(s.worstTradePnl)} icon={TrendingDown} tone="bad" />
            <StatCard label="Open Positions" value={`${s.openTrades}`} icon={Activity} />
          </div>
        </div>
      </section>

      {/* Equity curve */}
      <section className="px-4 sm:px-6 pb-10">
        <div className="max-w-5xl mx-auto">
          <div className="border border-border rounded-2xl bg-card p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-foreground">Equity curve</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Cumulative P&L from {points.length} closed trades</p>
              </div>
            </div>
            {points.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center">
                <Activity className="w-8 h-8 text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">No closed trades yet</p>
                <p className="text-[11px] text-muted-foreground/70 mt-1">Performance will appear once trades close</p>
              </div>
            ) : (
              <div className="h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={points}>
                    <defs>
                      <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="t" tickFormatter={(v) => format(new Date(v), "MMM d")} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <ReTooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                      formatter={(v: number) => [fmtMoney(v), "Cumulative P&L"]}
                      labelFormatter={(v) => format(new Date(v), "MMM d, HH:mm")}
                    />
                    <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="2 2" />
                    <Area type="monotone" dataKey="cumulative" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#curveFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent trades */}
      <section className="px-4 sm:px-6 pb-10">
        <div className="max-w-5xl mx-auto">
          <div className="border border-border rounded-2xl bg-card overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-border">
              <h2 className="text-base sm:text-lg font-bold text-foreground">Recent closed trades</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Last {trades.length} fills aggregated across all subscribers</p>
            </div>
            {trades.length === 0 ? (
              <div className="p-10 text-center">
                <Activity className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No closed trades to show</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/20 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="text-left px-4 py-2.5 font-medium">Symbol</th>
                      <th className="text-left px-4 py-2.5 font-medium">Side</th>
                      <th className="text-right px-4 py-2.5 font-medium">Entry</th>
                      <th className="text-right px-4 py-2.5 font-medium">Exit</th>
                      <th className="text-right px-4 py-2.5 font-medium">P&amp;L</th>
                      <th className="text-right px-4 py-2.5 font-medium">P&amp;L %</th>
                      <th className="text-right px-4 py-2.5 font-medium hidden sm:table-cell">Closed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((t) => {
                      const positive = (t.pnl ?? 0) >= 0;
                      return (
                        <tr key={t.id} className="border-t border-border hover:bg-muted/10">
                          <td className="px-4 py-2.5 font-mono text-xs text-foreground">{t.symbol}</td>
                          <td className="px-4 py-2.5">
                            <span className={cn(
                              "inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded",
                              t.side === "long" ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400",
                            )}>
                              {t.side}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-muted-foreground">{t.entryPrice.toFixed(2)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-muted-foreground">{t.exitPrice != null ? t.exitPrice.toFixed(2) : "—"}</td>
                          <td className={cn("px-4 py-2.5 text-right tabular-nums text-xs font-semibold", positive ? "text-green-400" : "text-red-400")}>
                            {t.pnl != null ? fmtMoney(t.pnl) : "—"}
                          </td>
                          <td className={cn("px-4 py-2.5 text-right tabular-nums text-xs", positive ? "text-green-400" : "text-red-400")}>
                            {t.pnlPercent != null ? fmtPct(t.pnlPercent) : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-[11px] text-muted-foreground hidden sm:table-cell">
                            {t.exitAt ? format(new Date(t.exitAt), "MMM d, HH:mm") : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-card/30 px-4 sm:px-6 py-12">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 tracking-tight">
            Run "{s.strategy.name}" on your account
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Sign up free, connect your exchange, and this strategy will trade for you 24/7.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 px-7 py-3 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-lg shadow-primary/30"
          >
            Get started free <ArrowRight className="w-4 h-4" />
          </Link>
          <p className="text-[11px] text-muted-foreground/70 mt-5 leading-relaxed">
            Past performance does not guarantee future results. Crypto trading involves substantial risk — only trade with capital you can afford to lose.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
