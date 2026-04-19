import { useGetTradingStatus, useEnableTrading, useDisableTrading, useGetApiKey, useGetSubscription, getGetTradingStatusQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Link } from "wouter";
import { TrendingUp, AlertTriangle, Play, Square, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const algorithms = [
  {
    id: "momentum",
    name: "Momentum",
    description: "Follows price trends. Buys when upward momentum detected, sells on reversal.",
    risk: "Medium",
  },
  {
    id: "mean_reversion",
    name: "Mean Reversion",
    description: "Trades towards the average. Buys oversold assets, sells overbought.",
    risk: "Low-Medium",
  },
  {
    id: "breakout",
    name: "Breakout",
    description: "Capitalizes on price breakouts above resistance or below support levels.",
    risk: "High",
  },
  {
    id: "scalping",
    name: "Scalping",
    description: "Executes many small trades to capture minor price movements throughout the day.",
    risk: "High",
  },
];

export default function TradingPage() {
  const queryClient = useQueryClient();
  const { data: tradingStatus } = useGetTradingStatus();
  const { data: apiKeyInfo } = useGetApiKey();
  const { data: subscription } = useGetSubscription();
  const enableTrading = useEnableTrading();
  const disableTrading = useDisableTrading();

  const canTrade = apiKeyInfo?.hasApiKey && subscription?.isSubscribed;

  const handleEnable = (algorithm: string) => {
    enableTrading.mutate(
      { data: { algorithm: algorithm as "momentum" | "mean_reversion" | "breakout" | "scalping" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTradingStatusQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
      }
    );
  };

  const handleDisable = () => {
    disableTrading.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTradingStatusQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
    });
  };

  return (
    <AppLayout>
      <div className="p-6 max-w-3xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">Trading Control</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage automated trading and algorithm selection</p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center",
                tradingStatus?.enabled ? "bg-green-500/10" : "bg-muted"
              )}>
                <TrendingUp className={cn("w-5 h-5", tradingStatus?.enabled ? "text-green-400" : "text-muted-foreground")} />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Trading is {tradingStatus?.enabled ? "active" : "inactive"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {tradingStatus?.enabled
                    ? `Running ${tradingStatus.algorithm || "algorithm"} · ${tradingStatus.totalTradesExecuted} trades executed`
                    : "No automated trades will execute while trading is disabled"
                  }
                </p>
              </div>
            </div>

            {tradingStatus?.enabled && (
              <button
                onClick={handleDisable}
                disabled={disableTrading.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-destructive/10 text-destructive border border-destructive/20 text-sm font-medium rounded hover:bg-destructive/20 transition-colors disabled:opacity-50"
              >
                <Square className="w-3.5 h-3.5" />
                {disableTrading.isPending ? "Stopping..." : "Stop trading"}
              </button>
            )}
          </div>
        </div>

        {!canTrade && (
          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4 mb-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-400 mb-1">Setup required before trading</p>
              <div className="space-y-1 text-muted-foreground text-xs">
                {!apiKeyInfo?.hasApiKey && (
                  <p>
                    <Link href="/api-keys" className="text-primary hover:underline">Connect your API keys</Link>
                    {" "}to execute trades on Delta Exchange
                  </p>
                )}
                {!subscription?.isSubscribed && (
                  <p>
                    <Link href="/subscription" className="text-primary hover:underline">Activate a subscription</Link>
                    {" "}to unlock algorithmic trading
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-sm font-medium text-foreground">Select Algorithm</h2>
          <Info className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <p className="text-xs text-muted-foreground mb-4">Choose which strategy to run when TradingView signals arrive</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {algorithms.map(algo => {
            const isActive = tradingStatus?.enabled && tradingStatus.algorithm === algo.id;
            const isSelected = tradingStatus?.algorithm === algo.id;

            return (
              <div
                key={algo.id}
                className={cn(
                  "bg-card border rounded-lg p-4 transition-colors",
                  isActive ? "border-primary/50 bg-primary/5" : "border-border",
                  isSelected && !isActive ? "border-primary/20" : ""
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-foreground">{algo.name}</h3>
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded font-medium",
                      algo.risk === "Low-Medium" ? "bg-green-500/10 text-green-400" :
                      algo.risk === "Medium" ? "bg-amber-500/10 text-amber-400" :
                      "bg-red-500/10 text-red-400"
                    )}>
                      {algo.risk} risk
                    </span>
                    {isActive && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-primary/10 text-primary">
                        Active
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{algo.description}</p>

                {!tradingStatus?.enabled && (
                  <button
                    onClick={() => handleEnable(algo.id)}
                    disabled={!canTrade || enableTrading.isPending}
                    className={cn(
                      "w-full flex items-center justify-center gap-2 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                      "border border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
                    )}
                  >
                    <Play className="w-3 h-3" />
                    {enableTrading.isPending ? "Starting..." : "Start with this algorithm"}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {tradingStatus?.enabled && (
          <div className="mt-4 p-4 bg-muted/30 border border-border rounded-lg">
            <div className="flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                Trading is currently active with the <strong className="text-foreground">{tradingStatus.algorithm}</strong> algorithm.
                To switch algorithms, stop trading first and then start with a different algorithm.
              </p>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
