import { useGetDashboardSummary, useGetRecentActivity, useEnableTrading, useDisableTrading, getGetDashboardSummaryQueryKey, getGetTradingStatusQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Link } from "wouter";
import {
  CheckCircle2,
  XCircle,
  Activity,
  Webhook,
  TrendingUp,
  Key,
  CreditCard,
  Clock,
  BarChart2,
  Copy,
  Check,
} from "lucide-react";
import { useState } from "react";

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

export default function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: summary, isLoading } = useGetDashboardSummary();
  const { data: activity } = useGetRecentActivity();
  const enableTrading = useEnableTrading();
  const disableTrading = useDisableTrading();
  const [copied, setCopied] = useState(false);

  const webhookUrl = `${window.location.origin}/api/webhook/tradingview`;

  const handleCopy = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleTrading = () => {
    if (summary?.tradingEnabled) {
      disableTrading.mutate(undefined, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() }),
      });
    } else {
      enableTrading.mutate({ data: { algorithm: (user?.selectedAlgorithm || "momentum") as "momentum" | "mean_reversion" | "breakout" | "scalping" } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTradingStatusQueryKey() });
        },
        onError: () => {},
      });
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
      <div className="p-6 max-w-6xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Welcome back, {user?.name}</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard label="Total Trades" value={summary?.totalTrades || 0} icon={BarChart2} />
          <StatCard label="Successful" value={summary?.successfulTrades || 0} sublabel={`${successRate}% success rate`} icon={CheckCircle2} accent />
          <StatCard label="Failed" value={summary?.failedTrades || 0} icon={XCircle} />
          <StatCard label="Webhooks" value={summary?.totalWebhooksReceived || 0} sublabel="TradingView signals" icon={Webhook} />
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
              {summary?.selectedAlgorithm && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-foreground">
                    <Activity className="w-3.5 h-3.5 text-muted-foreground" />
                    Algorithm
                  </div>
                  <span className="text-xs font-mono text-primary bg-primary/10 px-2 py-0.5 rounded">
                    {summary.selectedAlgorithm}
                  </span>
                </div>
              )}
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

          <div className="bg-card border border-border rounded-lg p-4 lg:col-span-2">
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">TradingView Webhook URL</h3>
            <p className="text-xs text-muted-foreground mb-3">
              Paste this URL in your TradingView alert webhook settings to receive signals.
              Set the webhook secret to your <code className="font-mono text-primary px-1 py-0.5 bg-primary/10 rounded text-[10px]">SESSION_SECRET</code> env var value.
            </p>
            <div className="flex items-center gap-2 bg-background border border-input rounded px-3 py-2">
              <code className="flex-1 text-xs font-mono text-foreground truncate">{webhookUrl}</code>
              <button
                onClick={handleCopy}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="mt-3 p-3 bg-muted/30 rounded border border-border">
              <p className="text-xs text-muted-foreground font-mono whitespace-pre-wrap">{`{
  "secret": "{{strategy.order.comment}}",
  "action": "{{strategy.order.action}}",
  "symbol": "{{ticker}}",
  "price": {{close}},
  "quantity": 1,
  "algorithm": "momentum"
}`}</p>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-medium text-foreground">Recent Activity</h3>
            <Link href="/logs/trades" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-border">
            {!activity?.length ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                No activity yet. Start trading to see logs here.
              </div>
            ) : (
              activity.map(item => (
                <div key={item.id} className="px-4 py-3 flex items-center gap-3">
                  <div className={cn(
                    "w-7 h-7 rounded flex items-center justify-center shrink-0",
                    item.type === "trade" ? "bg-primary/10" : "bg-muted"
                  )}>
                    {item.type === "trade" ? (
                      <TrendingUp className="w-3.5 h-3.5 text-primary" />
                    ) : (
                      <Webhook className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    {item.status && (
                      <span className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded font-medium",
                        item.status === "success" ? "bg-green-500/10 text-green-400" :
                        item.status === "failed" ? "bg-destructive/10 text-destructive" :
                        "bg-muted text-muted-foreground"
                      )}>
                        {item.status}
                      </span>
                    )}
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
