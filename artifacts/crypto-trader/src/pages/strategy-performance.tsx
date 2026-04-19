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
} from "recharts";
import { ArrowLeft, TrendingUp, TrendingDown, Activity, Target, AlertTriangle } from "lucide-react";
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
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to dashboard
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {s?.strategy?.name ?? "Strategy"} <span className="text-muted-foreground font-normal text-base">— performance</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {s?.strategy?.tradingPair ? `${s.strategy.tradingPair} · ` : ""}
            Showing your account's history. PnL is computed on closed round-trip trades.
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
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={equity} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#94a3b8" />
                  <ReferenceLine y={0} stroke="#ffffff30" />
                  <Tooltip
                    contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "#94a3b8" }}
                    formatter={(v: number) => [fmtMoney(v), "Cumulative P&L"]}
                  />
                  <Line type="monotone" dataKey="cumulative" stroke="#22d3ee" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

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
