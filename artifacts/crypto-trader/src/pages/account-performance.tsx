import { useEffect, useState } from "react";
import { useParams, Link } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import {
  ArrowLeft, Loader2, Wallet, TrendingUp, TrendingDown, Activity, Award,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, Legend,
} from "recharts";

interface MonthlyBucket { month: string; pnl: number; trades: number; wins: number; losses: number }
interface EquityPoint { date: string; cumulative: number }
interface AccountPerformance {
  account: { id: number; label: string | null; exchange: string; maskedApiKey: string; createdAt: string };
  balance: { available: boolean; usd: number | null; inr: number | null; display: string | null; message: string };
  lifetime: {
    totalTrades: number; closedTrades: number; openTrades: number;
    wins: number; losses: number; breakEven: number;
    winRate: number; totalPnl: number; averagePnl: number | null;
    bestTrade: number | null; worstTrade: number | null;
  };
  monthly: MonthlyBucket[];
  equityCurve: EquityPoint[];
}

const fmtMoney = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;
const fmtPct = (n: number) => `${n.toFixed(1)}%`;
const fmtMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleString("en-US", { month: "short", year: "2-digit" });
};

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; dataKey: string; payload: Record<string, unknown> }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#0a0a0a] border border-[#2a2a2a] rounded px-3 py-2 text-xs">
      {label && <p className="text-muted-foreground mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="text-foreground font-medium">
          {p.dataKey === "pnl" || p.dataKey === "cumulative"
            ? fmtMoney(p.value)
            : p.value}
        </p>
      ))}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: "good" | "bad" | "muted" }) {
  const color = accent === "good" ? "text-green-400" : accent === "bad" ? "text-red-400" : accent === "muted" ? "text-muted-foreground" : "text-foreground";
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
      <p className={`text-lg font-semibold ${color}`}>{value}</p>
    </div>
  );
}

export default function AccountPerformancePage() {
  const params = useParams<{ apiKeyId: string }>();
  const apiKeyId = params.apiKeyId;
  const [data, setData] = useState<AccountPerformance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!apiKeyId) return;
    setLoading(true);
    fetch(`/api/accounts/${apiKeyId}/performance`, { credentials: "include" })
      .then(async r => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || r.statusText);
        return r.json();
      })
      .then(setData)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [apiKeyId]);

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }
  if (error || !data) {
    return (
      <AppLayout>
        <div className="p-6">
          <Link href="/api-keys" className="text-sm text-primary hover:underline flex items-center gap-1 mb-4">
            <ArrowLeft className="w-4 h-4" /> Back to API Keys
          </Link>
          <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-4">
            {error || "Account not found"}
          </div>
        </div>
      </AppLayout>
    );
  }

  const { account, balance, lifetime, monthly, equityCurve } = data;
  const equityForChart = equityCurve.map((p, i) => ({ idx: i + 1, cumulative: p.cumulative, date: new Date(p.date).toLocaleDateString() }));
  const pnlPositive = lifetime.totalPnl >= 0;

  return (
    <AppLayout>
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div>
          <Link href="/api-keys" className="text-sm text-primary hover:underline flex items-center gap-1 mb-3">
            <ArrowLeft className="w-4 h-4" /> Back to API Keys
          </Link>
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-xl font-semibold text-foreground">
                {account.label || `Account #${account.id}`}
              </h1>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                {account.exchange} · {account.maskedApiKey}
              </p>
            </div>
            <div className="bg-card border border-border rounded-lg px-4 py-3 flex items-center gap-3">
              <Wallet className="w-5 h-5 text-primary" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Live balance</p>
                <p className="text-sm font-semibold text-foreground">
                  {balance.available ? balance.display : <span className="text-muted-foreground">{balance.message}</span>}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Total P&L" value={fmtMoney(lifetime.totalPnl)} accent={pnlPositive ? "good" : "bad"} />
          <StatCard label="Win Rate" value={fmtPct(lifetime.winRate)} />
          <StatCard label="Closed Trades" value={String(lifetime.closedTrades)} />
          <StatCard label="Open Trades" value={String(lifetime.openTrades)} accent="muted" />
          <StatCard label="Best Trade" value={lifetime.bestTrade != null ? fmtMoney(lifetime.bestTrade) : "—"} accent="good" />
          <StatCard label="Worst Trade" value={lifetime.worstTrade != null ? fmtMoney(lifetime.worstTrade) : "—"} accent="bad" />
          <StatCard label="Average Trade" value={lifetime.averagePnl != null ? fmtMoney(lifetime.averagePnl) : "—"} accent={(lifetime.averagePnl ?? 0) >= 0 ? "good" : "bad"} />
          <StatCard label="Wins / Losses" value={`${lifetime.wins} / ${lifetime.losses}`} />
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-foreground">Equity Curve</h2>
          </div>
          {equityForChart.length === 0 ? (
            <p className="text-xs text-muted-foreground py-12 text-center">No closed trades yet on this account.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={equityForChart}>
                <defs>
                  <linearGradient id="acctEquity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="idx" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine y={0} stroke="#475569" strokeDasharray="2 2" />
                <Area type="monotone" dataKey="cumulative" stroke="#22d3ee" strokeWidth={2} fill="url(#acctEquity)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Monthly Profit / Loss</h2>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
              <Tooltip content={<ChartTooltip />} labelFormatter={fmtMonth} />
              <ReferenceLine y={0} stroke="#475569" />
              <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                {monthly.map((m, i) => (
                  <Cell key={i} fill={m.pnl >= 0 ? "#22c55e" : "#ef4444"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2">
            {monthly.map(m => (
              <div key={m.month} className="text-center bg-muted/30 rounded p-2">
                <p className="text-[10px] text-muted-foreground">{fmtMonth(m.month)}</p>
                <p className={`text-xs font-semibold ${m.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>{fmtMoney(m.pnl)}</p>
                <p className="text-[10px] text-muted-foreground">{m.trades} trade{m.trades !== 1 ? "s" : ""}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-foreground">Monthly Trade Volume</h2>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} labelFormatter={fmtMonth} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="wins" name="Wins" stackId="a" fill="#22c55e" radius={[0, 0, 0, 0]} />
              <Bar dataKey="losses" name="Losses" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </AppLayout>
  );
}
