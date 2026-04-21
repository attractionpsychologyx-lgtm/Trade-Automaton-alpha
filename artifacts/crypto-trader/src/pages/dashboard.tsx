import { useState } from "react";
import { useGetDashboardSummary, useEnableTrading, useDisableTrading, getGetDashboardSummaryQueryKey, getGetTradingStatusQueryKey } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { StrategyPerformanceCards } from "@/components/strategy-performance-cards";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Link } from "wouter";
import {
  CheckCircle2,
  XCircle,
  Webhook,
  TrendingUp,
  TrendingDown,
  Key,
  CreditCard,
  Clock,
  BarChart2,
  Wallet,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Mail,
  AlertCircle,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, Tooltip, ReferenceLine } from "recharts";

interface MyAccountMonthly { month: string; pnl: number; trades: number; wins: number; losses: number }
interface MyAccount {
  id: number;
  label: string | null;
  exchange: string;
  maskedApiKey: string;
  balance: { available: boolean; usd: number | null; display: string | null; message: string };
  lifetime: { totalTrades: number; closedTrades: number; wins: number; losses: number; totalPnl: number; winRate: number };
  monthly: MyAccountMonthly[];
}
interface MyAccountsResponse { userId: number; accounts: MyAccount[] }

function fmtMoney(n: number) { return `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`; }
function monthShort(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleString("en-US", { month: "short" });
}

function AccountSpotlightCard({ acct, index }: { acct: MyAccount; index: number }) {
  const positive = acct.lifetime.totalPnl >= 0;
  const hasTrades = acct.monthly.some(m => m.trades > 0);
  return (
    <Link href={`/accounts/${acct.id}/performance`}>
      <div className={cn(
        "group relative rounded-xl border-2 p-5 cursor-pointer transition-all hover:scale-[1.01] hover:shadow-lg overflow-hidden",
        positive
          ? "border-green-500/30 bg-gradient-to-br from-green-500/10 via-card to-card hover:border-green-500/50 hover:shadow-green-500/10"
          : acct.lifetime.closedTrades === 0
            ? "border-primary/30 bg-gradient-to-br from-primary/5 via-card to-card hover:border-primary/50"
            : "border-red-500/30 bg-gradient-to-br from-red-500/10 via-card to-card hover:border-red-500/50 hover:shadow-red-500/10",
      )}>
        <div className="absolute top-3 right-3 text-[10px] uppercase tracking-wider text-muted-foreground/70 font-medium opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
          View details <ChevronRight className="w-3 h-3" />
        </div>

        <div className="flex items-start gap-3 mb-4">
          <div className={cn(
            "w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm",
            positive ? "bg-green-500/20 text-green-400" : "bg-primary/20 text-primary"
          )}>
            #{index + 1}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate">
              {acct.label || `Account ${index + 1}`}
            </p>
            <p className="text-[11px] text-muted-foreground font-mono truncate">
              {acct.exchange} · {acct.maskedApiKey}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-4">
          <div>
            <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
              <Wallet className="w-3 h-3" /> Funds
            </div>
            <p className="text-sm font-bold text-foreground truncate" title={acct.balance.message}>
              {acct.balance.available
                ? acct.balance.display
                : <span className="text-xs text-muted-foreground font-normal">N/A</span>}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">P&L</p>
            <p className={cn(
              "text-base font-bold flex items-center gap-1",
              positive ? "text-green-400" : "text-red-400"
            )}>
              {positive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {fmtMoney(acct.lifetime.totalPnl)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Win Rate</p>
            <p className="text-base font-bold text-foreground">{acct.lifetime.winRate.toFixed(0)}%</p>
            <p className="text-[10px] text-muted-foreground">
              {acct.lifetime.wins}W / {acct.lifetime.losses}L
            </p>
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">Monthly Performance</p>
          {hasTrades ? (
            <ResponsiveContainer width="100%" height={70}>
              <BarChart data={acct.monthly} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <Tooltip
                  cursor={{ fill: "rgba(148,163,184,0.08)" }}
                  contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 4, fontSize: 11, padding: "4px 8px" }}
                  formatter={(value: number, _n, props) => [
                    `${fmtMoney(value)} · ${(props.payload as { trades: number }).trades} trades`,
                    "P&L",
                  ]}
                  labelFormatter={monthShort}
                />
                <XAxis dataKey="month" tickFormatter={monthShort} tick={{ fill: "#94a3b8", fontSize: 9 }} axisLine={false} tickLine={false} interval={0} />
                <ReferenceLine y={0} stroke="#475569" />
                <Bar dataKey="pnl" radius={[2, 2, 0, 0]}>
                  {acct.monthly.map((m, i) => (
                    <Cell key={i} fill={m.pnl >= 0 ? "#22c55e" : "#ef4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[70px] flex items-center justify-center bg-muted/10 rounded">
              <p className="text-[11px] text-muted-foreground italic">No trades yet</p>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

function MyAccountsSpotlight() {
  const { data, isLoading } = useQuery<MyAccountsResponse>({
    queryKey: ["my-accounts-performance"],
    queryFn: async () => {
      const res = await fetch("/api/my/accounts/performance", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<MyAccountsResponse>;
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  if (isLoading) {
    return (
      <div className="mb-6 bg-gradient-to-r from-primary/5 via-card to-card border border-primary/20 rounded-xl p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Loading your accounts…
        </div>
      </div>
    );
  }

  const accounts = data?.accounts ?? [];
  if (accounts.length === 0) {
    return (
      <div className="mb-6 bg-gradient-to-r from-primary/10 via-card to-card border-2 border-dashed border-primary/30 rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Your Account Performance</h2>
          </div>
          <p className="text-sm text-muted-foreground">Connect an exchange account to see your live balance and trading performance here.</p>
        </div>
        <Link href="/api-keys">
          <button className="shrink-0 text-xs px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition-opacity">
            + Connect account
          </button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary/15 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Your Account Performance</h2>
            <p className="text-[11px] text-muted-foreground">Live balance + monthly P&L for each connected exchange account · click any card for detailed charts</p>
          </div>
        </div>
        <Link href="/api-keys">
          <button className="text-[11px] text-primary hover:underline flex items-center gap-1">
            Manage accounts <ChevronRight className="w-3 h-3" />
          </button>
        </Link>
      </div>
      <div className={cn(
        "grid gap-3",
        accounts.length === 1 ? "grid-cols-1" :
        accounts.length === 2 ? "grid-cols-1 md:grid-cols-2" :
        "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
      )}>
        {accounts.map((acct, i) => (
          <AccountSpotlightCard key={acct.id} acct={acct} index={i} />
        ))}
      </div>
    </div>
  );
}

interface BalanceData {
  hasApiKey: boolean;
  balance: string | null;
  message: string | null;
}

interface TradeEntry {
  id: number;
  symbol: string;
  action: string;
  quantity: string;
  price: string | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

function StatusBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium",
      active ? "bg-green-500/10 text-green-400" : "bg-muted text-muted-foreground"
    )}>
      <span className={cn("w-1.5 h-1.5 rounded-full", active ? "bg-green-400" : "bg-muted-foreground")} />
      {label}
    </span>
  );
}

function StatCard({ label, value, sublabel, icon: Icon, accent }: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ElementType;
  accent?: boolean;
}) {
  return (
    <div className={cn(
      "bg-card border border-border rounded-lg p-4",
      accent && "border-primary/30 bg-primary/5"
    )}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
        <Icon className={cn("w-4 h-4", accent ? "text-primary" : "text-muted-foreground")} />
      </div>
      <p className={cn("text-2xl font-bold font-mono", accent ? "text-primary" : "text-foreground")}>{value}</p>
      {sublabel && <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>}
    </div>
  );
}

function BalanceCard() {
  const { data, isLoading, refetch, isFetching } = useQuery<BalanceData>({
    queryKey: ["dashboard-balance"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard/balance", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch balance");
      return res.json() as Promise<BalanceData>;
    },
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: 5 * 60_000,
    retry: false,
  });

  return (
    <div className="bg-card border border-primary/30 bg-primary/5 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Account Balance</span>
        <div className="flex items-center gap-1">
          {isFetching && <div className="w-3 h-3 border border-primary border-t-transparent rounded-full animate-spin" />}
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="p-0.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
            title="Refresh balance"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <Wallet className="w-4 h-4 text-primary" />
        </div>
      </div>
      {isLoading ? (
        <div className="h-8 bg-muted/30 rounded animate-pulse w-32" />
      ) : !data?.hasApiKey ? (
        <div>
          <p className="text-lg font-bold text-muted-foreground">—</p>
          <Link href="/api-keys">
            <p className="text-xs text-primary hover:underline mt-1 cursor-pointer">Connect API keys →</p>
          </Link>
        </div>
      ) : data.balance ? (
        <div>
          <p className="text-2xl font-bold font-mono text-primary">{data.balance}</p>
          <p className="text-xs text-muted-foreground mt-1">Available on Delta Exchange (USD + ₹INR)</p>
        </div>
      ) : (
        <div>
          <p className="text-lg font-bold text-muted-foreground">Unavailable</p>
          <p className="text-xs text-destructive mt-1 truncate">{data.message || "Could not fetch"}</p>
        </div>
      )}
    </div>
  );
}

function RecentTradesTable() {
  const { data: trades = [], isLoading } = useQuery<TradeEntry[]>({
    queryKey: ["dashboard-recent-trades"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard/recent-trades", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<TradeEntry[]>;
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return (
    <div className="bg-card border border-border rounded-lg">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">Last 5 Trades</h3>
        <Link href="/logs/trades" className="text-xs text-primary hover:underline">View all →</Link>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : trades.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <BarChart2 className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No trades yet</p>
          <p className="text-xs text-muted-foreground mt-0.5">Trades will appear here once TradingView sends a signal</p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {trades.map(trade => {
            const isBuy = trade.action === "buy";
            const isSuccess = trade.status === "success";
            return (
              <div key={trade.id} className="px-4 py-3 flex items-center gap-3">
                <div className={cn(
                  "w-8 h-8 rounded flex items-center justify-center shrink-0",
                  isBuy ? "bg-green-500/10" : "bg-red-500/10"
                )}>
                  {isBuy
                    ? <ArrowUpRight className="w-4 h-4 text-green-400" />
                    : <ArrowDownRight className="w-4 h-4 text-red-400" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[10px] font-bold px-1.5 py-0.5 rounded",
                      isBuy ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"
                    )}>
                      {trade.action.toUpperCase()}
                    </span>
                    <span className="text-sm font-semibold text-foreground font-mono">{trade.symbol}</span>
                    <span className="text-xs text-muted-foreground">×{trade.quantity}</span>
                    {trade.price && (
                      <span className="text-xs text-muted-foreground">@ ${trade.price}</span>
                    )}
                  </div>
                  {trade.errorMessage && (
                    <p className="text-[11px] text-destructive mt-0.5 truncate">{trade.errorMessage}</p>
                  )}
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.5 rounded font-medium",
                    isSuccess ? "bg-green-500/10 text-green-400" : "bg-destructive/10 text-destructive"
                  )}>
                    {isSuccess ? "Success" : "Failed"}
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground whitespace-nowrap">
                    <Clock className="w-3 h-3" />
                    {new Date(trade.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EmailVerificationBanner() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [configError, setConfigError] = useState(false);

  if (!user || user.isEmailVerified) return null;

  const handleResend = async () => {
    setSending(true);
    setError("");
    setConfigError(false);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json() as { message?: string; error?: string };
      if (res.ok) {
        setSent(true);
        queryClient.invalidateQueries();
      } else if (res.status === 503 || data.error === "email_config_error") {
        setConfigError(true);
        setError(data.message ?? "Email service is temporarily unavailable.");
      } else {
        setError(data.message ?? "Failed to send email. Please try again.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`mb-5 flex items-start gap-3 px-4 py-3 rounded-lg border ${configError ? "bg-red-500/10 border-red-500/30" : "bg-amber-500/10 border-amber-500/30"}`}>
      <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${configError ? "text-red-400" : "text-amber-400"}`} />
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${configError ? "text-red-400" : "text-amber-400"}`}>
          {configError ? "Email service not configured" : "Verify your email address"}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {configError
            ? "The admin needs to verify the sending domain on Resend. You can still use all features — ask the admin to verify your email manually from the admin panel."
            : <>Your account email is <strong className="text-foreground">{user.email}</strong>. Check your inbox for a verification link or click Resend.</>
          }
        </p>
        {error && !configError && <p className="text-xs text-destructive mt-1">{error}</p>}
        {sent && <p className="text-xs text-green-400 mt-1">Verification email sent! Check your inbox.</p>}
      </div>
      {!sent && !configError && (
        <button
          onClick={handleResend}
          disabled={sending}
          className="shrink-0 flex items-center gap-1.5 text-xs px-3 py-1.5 border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 rounded transition-colors disabled:opacity-50"
        >
          <Mail className="w-3 h-3" />
          {sending ? "Sending..." : "Resend"}
        </button>
      )}
    </div>
  );
}

interface AccountPnlSummaryRow {
  accountId: number;
  accountLabel: string;
  exchange: string;
  today: number;
  last7d: number;
  last30d: number;
  lifetime: number;
}
interface AccountPnlSummaryResponse { accounts: AccountPnlSummaryRow[] }

function PnlCell({ value }: { value: number | string | null | undefined }) {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const positive = safe >= 0;
  return (
    <span className={cn("font-mono text-xs font-semibold", positive ? "text-green-400" : "text-red-400")}>
      {positive ? "+" : ""}{safe.toFixed(2)}
    </span>
  );
}

function AccountPnlSummary() {
  const { data, isLoading } = useQuery<AccountPnlSummaryResponse>({
    queryKey: ["my-accounts-pnl-summary"],
    queryFn: async () => {
      const res = await fetch("/api/my/accounts/pnl-summary", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<AccountPnlSummaryResponse>;
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchOnWindowFocus: false,
  });

  if (isLoading || !data || data.accounts.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden mb-5">
      <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Per-account P&amp;L</h3>
        <span className="text-[10px] text-muted-foreground">Realised, USD</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/20">
            <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left font-medium px-4 py-2">Account</th>
              <th className="text-right font-medium px-3 py-2">Today</th>
              <th className="text-right font-medium px-3 py-2">7d</th>
              <th className="text-right font-medium px-3 py-2">30d</th>
              <th className="text-right font-medium px-4 py-2">Lifetime</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.accounts.map(a => (
              <tr key={a.accountId} className="hover:bg-muted/10">
                <td className="px-4 py-2.5">
                  <Link href={`/accounts/${a.accountId}/performance`}>
                    <div className="flex items-center gap-2 cursor-pointer">
                      <span className="text-sm font-medium text-foreground hover:text-primary truncate">{a.accountLabel}</span>
                      <span className="text-[10px] text-muted-foreground uppercase">{a.exchange.replace("_futures", "")}</span>
                    </div>
                  </Link>
                </td>
                <td className="text-right px-3 py-2.5"><PnlCell value={a.today} /></td>
                <td className="text-right px-3 py-2.5"><PnlCell value={a.last7d} /></td>
                <td className="text-right px-3 py-2.5"><PnlCell value={a.last30d} /></td>
                <td className="text-right px-4 py-2.5"><PnlCell value={a.lifetime} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: summary, isLoading } = useGetDashboardSummary();
  const enableTrading = useEnableTrading();
  const disableTrading = useDisableTrading();

  const handleToggleTrading = () => {
    if (summary?.tradingEnabled) {
      disableTrading.mutate(undefined, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() }),
      });
    } else {
      enableTrading.mutate(
        { data: { algorithm: (user?.selectedAlgorithm || "momentum") as "momentum" | "mean_reversion" | "breakout" | "scalping" } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetTradingStatusQueryKey() });
          },
          onError: () => {},
        }
      );
    }
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  const successRate = summary && summary.totalTrades > 0
    ? Math.round((summary.successfulTrades / summary.totalTrades) * 100)
    : 0;

  return (
    <AppLayout>
      <div className="p-4 sm:p-6 max-w-6xl">
        <div className="mb-5 sm:mb-6">
          <h1 className="text-lg sm:text-xl font-semibold text-foreground">Dashboard</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Welcome back, {user?.name}</p>
        </div>

        <EmailVerificationBanner />

        <MyAccountsSpotlight />
        <AccountPnlSummary />

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
          <div className="col-span-2 lg:col-span-2">
            <BalanceCard />
          </div>
          <StatCard label="Total Trades" value={summary?.totalTrades || 0} icon={BarChart2} />
          <StatCard label="Successful" value={summary?.successfulTrades || 0} sublabel={`${successRate}% success`} icon={CheckCircle2} accent />
          <StatCard label="Failed" value={summary?.failedTrades || 0} icon={XCircle} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">System Status</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <Key className="w-3.5 h-3.5 text-muted-foreground" />
                  API Keys
                </div>
                <StatusBadge active={!!summary?.hasApiKey} label={summary?.hasApiKey ? "Connected" : "Missing"} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <CreditCard className="w-3.5 h-3.5 text-muted-foreground" />
                  Subscription
                </div>
                <StatusBadge active={!!summary?.isSubscribed} label={summary?.isSubscribed ? "Active" : "Inactive"} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <TrendingUp className="w-3.5 h-3.5 text-muted-foreground" />
                  Trading
                </div>
                <StatusBadge active={!!summary?.tradingEnabled} label={summary?.tradingEnabled ? "Live" : "Stopped"} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <Webhook className="w-3.5 h-3.5 text-muted-foreground" />
                  Webhooks
                </div>
                <span className="text-xs font-mono text-muted-foreground">{summary?.totalWebhooksReceived || 0} received</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border space-y-2">
              {!summary?.hasApiKey && (
                <Link href="/api-keys">
                  <button className="w-full text-xs py-1.5 px-3 border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 rounded transition-colors text-left">
                    + Connect API keys
                  </button>
                </Link>
              )}
              {!summary?.isSubscribed && (
                <Link href="/subscription">
                  <button className="w-full text-xs py-1.5 px-3 border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 rounded transition-colors text-left">
                    + Activate subscription
                  </button>
                </Link>
              )}
              {summary?.hasApiKey && summary?.isSubscribed && (
                <button
                  onClick={handleToggleTrading}
                  disabled={enableTrading.isPending || disableTrading.isPending}
                  className={cn(
                    "w-full text-xs py-2 px-3 rounded font-medium transition-colors disabled:opacity-50",
                    summary.tradingEnabled
                      ? "bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20"
                      : "bg-primary text-primary-foreground hover:opacity-90"
                  )}
                >
                  {summary.tradingEnabled ? "Stop trading" : "Start trading"}
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            <RecentTradesTable />
          </div>
        </div>

        <div className="mt-6">
          <StrategyPerformanceCards />
        </div>
      </div>
    </AppLayout>
  );
}
