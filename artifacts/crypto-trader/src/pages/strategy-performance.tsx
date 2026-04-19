import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { format } from "date-fns";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import { ArrowLeft, TrendingUp, TrendingDown, Activity, Target, AlertTriangle, PieChart as PieIcon, BarChart3 } from "lucide-react";
import { AppLayout } from "@/components/layout/app-layout";
import { cn } from "@/lib/utils";

interface PerformanceSummary {
  scope: "mine" | "all";
  strategy: { id: number; name: string; slug: string; tradingPair: string | null; timeframe: string | null; isActive: boolean };
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakEvenTrades: number;
  winRate: number;
  totalPnl: number;
  averagePnl: number;
  bestTradePnl: number;
  worstTradePnl: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
}

interface TradeRow {
  id: number;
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

interface EquityPoint {
  t: string;
  pnl: number;
  cumulative: number;
}

const fmtMoney = (n: number) => {
  const sign = n >= 0 ? "+" : "";
  return `${sign}${n.toFixed(4)}`;
};
const fmtPct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

function StatCard({
  label,
  value,
  hint,
  tone = "default",
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "good" | "bad";
  icon?: React.ElementType;
}) {
  return (
    <div className="border border-border bg-card rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
        {Icon && <Icon className="w-3.5 h-3.5 text-muted-foreground" />}
      </div>
      <p
        className={cn(
          "text-xl font-bold",
          tone === "good" && "text-green-400",
          tone === "bad" && "text-red-400",
          tone === "default" && "text-foreground",
        )}
      >
        {value}
      </p>
      {hint && <p className="text-[11px] text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

export default function StrategyPerformancePage() {
  const { id } = useParams<{ id: string }>();
  const strategyId = Number(id);

  const summaryQ = useQuery<PerformanceSummary>({
    queryKey: ["strategy-performance", strategyId, "summary"],
    enabled: Number.isFinite(strategyId),
    queryFn: async () => {
      const r = await fetch(`/api/strategy-performance/${strategyId}`);
      if (!r.ok) throw new Error(`Failed: ${r.status}`);
      return r.json();
    },
  });

  const tradesQ = useQuery<{ trades: TradeRow[] }>({
    queryKey: ["strategy-performance", strategyId, "trades"],
    enabled: Number.isFinite(strategyId),
    queryFn: async () => {
      const r = await fetch(`/api/strategy-performance/${strategyId}/trades?limit=100`);
      if (!r.ok) throw new Error(`Failed: ${r.status}`);
      return r.json();
    },
  });

  const equityQ = useQuery<{ points: EquityPoint[] }>({
    queryKey: ["strategy-performance", strategyId, "equity"],
    enabled: Number.isFinite(strategyId),
    queryFn: async () => {
      const r = await fetch(`/api/strategy-performance/${strategyId}/equity-curve`);
      if (!r.ok) throw new Error(`Failed: ${r.status}`);
      return r.json();
    },
  });

  if (!Number.isFinite(strategyId)) {
    return (
      <AppLayout>
        <div className="p-6 text-sm text-muted-foreground">Invalid strategy id.</div>
      </AppLayout>
    );
  }

  const s = summaryQ.data;
  const trades = tradesQ.data?.trades ?? [];
  const equity = (equityQ.data?.points ?? []).map((p) => ({
    ...p,
    label: format(new Date(p.t), "MMM d HH:mm"),
  }));

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <Link href="/strategies" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to strategies
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {s?.strategy?.name ?? "Strategy"} <span className="text-muted-foreground font-normal text-base">— performance</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {s?.strategy?.tradingPair ? `${s.strategy.tradingPair} · ` : ""}
            Showing your account's history. PnL is computed on closed round-trip trades.
          </p>
          <p className="text-[10px] text-muted-foreground/80 mt-2 italic leading-relaxed">
            Performance figures shown above do not include trading fees, funding charges or slippage incurred on the exchange. Past performance is for reference only and is not a guarantee of future results.
          </p>
        </div>

        {/* Summary cards */}
        {summaryQ.isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />
            ))}
          </div>
        ) : summaryQ.isError || !s ? (
          <div className="border border-red-500/30 bg-red-500/5 rounded-xl p-4 text-sm text-red-300">
            Failed to load performance summary.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard label="Total Trades" value={String(s.totalTrades)} hint={`${s.openTrades} open · ${s.closedTrades} closed`} icon={Activity} />
            <StatCard label="Win Rate" value={s.closedTrades > 0 ? `${s.winRate.toFixed(1)}%` : "—"} hint={`${s.winningTrades}W / ${s.losingTrades}L`} icon={Target} />
            <StatCard label="Total P&L" value={fmtMoney(s.totalPnl)} tone={s.totalPnl > 0 ? "good" : s.totalPnl < 0 ? "bad" : "default"} icon={s.totalPnl >= 0 ? TrendingUp : TrendingDown} />
            <StatCard label="Average P&L" value={fmtMoney(s.averagePnl)} tone={s.averagePnl > 0 ? "good" : s.averagePnl < 0 ? "bad" : "default"} hint="per closed trade" />
            <StatCard label="Best Trade" value={fmtMoney(s.bestTradePnl)} tone="good" icon={TrendingUp} />
            <StatCard label="Worst Trade" value={fmtMoney(s.worstTradePnl)} tone="bad" icon={TrendingDown} />
            <StatCard label="Max Drawdown" value={fmtMoney(-Math.abs(s.maxDrawdown))} tone="bad" hint={`${s.maxDrawdownPercent.toFixed(1)}% from peak`} icon={AlertTriangle} />
            <StatCard label="Status" value={s.strategy.isActive ? "Active" : "Paused"} tone={s.strategy.isActive ? "good" : "default"} />
          </div>
        )}

        {/* Equity curve */}
        <div className="border border-border bg-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-foreground">Equity Curve</p>
            <p className="text-[11px] text-muted-foreground">cumulative P&L over closed trades</p>
          </div>
          {equityQ.isLoading ? (
            <div className="h-64 bg-muted/10 rounded animate-pulse" />
          ) : equity.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
              No closed trades yet — chart will populate as your strategy completes round trips.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equity} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                  <ReferenceLine y={0} stroke="#ffffff30" />
                  <Tooltip
                    contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "#94a3b8" }}
                    formatter={(v: number) => [fmtMoney(v), "Cumulative P&L"]}
                  />
                  <Area type="monotone" dataKey="cumulative" stroke="#22d3ee" strokeWidth={2} fill="url(#equityFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* P&L per trade + Win/Loss split */}
        {s && trades.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="border border-border bg-card rounded-xl p-4 lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" /> P&L per trade
                </p>
                <p className="text-[11px] text-muted-foreground">Last {Math.min(trades.length, 30)} closed</p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[...trades]
                      .filter((t) => t.pnl != null && t.exitAt)
                      .slice(0, 30)
                      .reverse()
                      .map((t, i) => ({
                        idx: i + 1,
                        pnl: t.pnl ?? 0,
                        symbol: t.symbol,
                        exit: t.exitAt ? format(new Date(t.exitAt), "MMM d HH:mm") : "",
                      }))}
                    margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                    <XAxis dataKey="idx" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                    <ReferenceLine y={0} stroke="#ffffff30" />
                    <Tooltip
                      contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, fontSize: 12 }}
                      labelStyle={{ color: "#94a3b8" }}
                      formatter={(v: number) => [fmtMoney(v), "P&L"]}
                      labelFormatter={(_: unknown, payload: Array<{ payload?: { symbol?: string; exit?: string } }>) => {
                        const p = payload?.[0]?.payload;
                        return p ? `${p.symbol ?? ""} · ${p.exit ?? ""}` : "";
                      }}
                    />
                    <Bar dataKey="pnl" radius={[3, 3, 0, 0]}>
                      {[...trades]
                        .filter((t) => t.pnl != null && t.exitAt)
                        .slice(0, 30)
                        .reverse()
                        .map((t, i) => (
                          <Cell key={i} fill={(t.pnl ?? 0) >= 0 ? "#22c55e" : "#ef4444"} />
                        ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-border bg-card rounded-xl p-4">
              <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-primary" /> Win / Loss split
              </p>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Wins", value: s.winningTrades, color: "#22c55e" },
                        { name: "Losses", value: s.losingTrades, color: "#ef4444" },
                        { name: "Break-even", value: s.breakEvenTrades, color: "#64748b" },
                      ].filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {[
                        { name: "Wins", color: "#22c55e" },
                        { name: "Losses", color: "#ef4444" },
                        { name: "Break-even", color: "#64748b" },
                      ].map((d, i) => (
                        <Cell key={i} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, fontSize: 12 }}
                      formatter={(v: number, name: string) => [`${v} trade${v === 1 ? "" : "s"}`, name]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} iconSize={8} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-base font-bold text-green-400">{s.winningTrades}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Wins</p>
                </div>
                <div>
                  <p className="text-base font-bold text-red-400">{s.losingTrades}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Losses</p>
                </div>
                <div>
                  <p className="text-base font-bold text-muted-foreground">{s.breakEvenTrades}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Break-even</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Drawdown over time */}
        {equity.length > 1 && (() => {
          let peak = -Infinity;
          const ddSeries = equity.map((p) => {
            if (p.cumulative > peak) peak = p.cumulative;
            return { label: p.label, drawdown: p.cumulative - peak };
          });
          return (
            <div className="border border-border bg-card rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-red-400" /> Drawdown
                </p>
                <p className="text-[11px] text-muted-foreground">distance below the running peak</p>
              </div>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={ddSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="ddFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity={0} />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity={0.4} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                    <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                    <ReferenceLine y={0} stroke="#ffffff30" />
                    <Tooltip
                      contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, fontSize: 12 }}
                      labelStyle={{ color: "#94a3b8" }}
                      formatter={(v: number) => [fmtMoney(v), "Drawdown"]}
                    />
                    <Area type="monotone" dataKey="drawdown" stroke="#ef4444" strokeWidth={2} fill="url(#ddFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          );
        })()}

        {/* Trades table */}
        <div className="border border-border bg-card rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">Recent Trades</p>
            <p className="text-[11px] text-muted-foreground">Last {trades.length} closed</p>
          </div>
          {tradesQ.isLoading ? (
            <div className="p-6 text-center text-xs text-muted-foreground">Loading trades…</div>
          ) : trades.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No closed trades yet for this strategy.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/20 text-muted-foreground">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Closed</th>
                    <th className="text-left font-semibold px-3 py-2">Symbol</th>
                    <th className="text-left font-semibold px-3 py-2">Side</th>
                    <th className="text-right font-semibold px-3 py-2">Qty</th>
                    <th className="text-right font-semibold px-3 py-2">Entry</th>
                    <th className="text-right font-semibold px-3 py-2">Exit</th>
                    <th className="text-right font-semibold px-3 py-2">P&L</th>
                    <th className="text-right font-semibold px-3 py-2">P&L %</th>
                  </tr>
                </thead>
                <tbody>
                  {trades.map((t) => {
                    const pnlTone = (t.pnl ?? 0) > 0 ? "text-green-400" : (t.pnl ?? 0) < 0 ? "text-red-400" : "text-muted-foreground";
                    return (
                      <tr key={t.id} className="border-t border-border hover:bg-muted/10">
                        <td className="px-3 py-2 text-muted-foreground">{t.exitAt ? format(new Date(t.exitAt), "MMM d, HH:mm") : "—"}</td>
                        <td className="px-3 py-2 font-mono text-foreground">{t.symbol}</td>
                        <td className="px-3 py-2">
                          <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase", t.side === "long" ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400")}>
                            {t.side}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{t.quantity}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{t.entryPrice.toFixed(4)}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{t.exitPrice?.toFixed(4) ?? "—"}</td>
                        <td className={cn("px-3 py-2 text-right font-semibold", pnlTone)}>{t.pnl != null ? fmtMoney(t.pnl) : "—"}</td>
                        <td className={cn("px-3 py-2 text-right", pnlTone)}>{t.pnlPercent != null ? fmtPct(t.pnlPercent) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
