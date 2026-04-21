import {
  useGetTradingStatus,
  useEnableTrading,
  useDisableTrading,
  useGetApiKey,
  useGetSubscription,
  getGetTradingStatusQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Link } from "wouter";
import {
  TrendingUp,
  AlertTriangle,
  Play,
  Square,
  CheckCircle2,
  Circle,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function TradingPage() {
  const queryClient = useQueryClient();
  const { data: tradingStatus } = useGetTradingStatus();
  const { data: apiKeyInfo } = useGetApiKey();
  const { data: subscription } = useGetSubscription();
  const enableTrading = useEnableTrading();
  const disableTrading = useDisableTrading();

  const hasApiKey = !!apiKeyInfo?.hasApiKey;
  const isSubscribed = !!subscription?.isSubscribed;
  const canTrade = hasApiKey && isSubscribed;
  const isActive = !!tradingStatus?.enabled;

  const handleEnable = () => {
    enableTrading.mutate(
      { data: { algorithm: "momentum" } },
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
          <h1 className="text-xl font-semibold text-foreground">Auto Trading</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Our algorithms run automatically and execute trades on your connected exchange
          </p>
        </div>

        <div className={cn(
          "rounded-lg border p-5 mb-5 transition-colors",
          isActive
            ? "bg-green-500/5 border-green-500/30"
            : "bg-card border-border"
        )}>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={cn(
                "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                isActive ? "bg-green-500/15" : "bg-muted"
              )}>
                <TrendingUp className={cn(
                  "w-6 h-6",
                  isActive ? "text-green-400" : "text-muted-foreground"
                )} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {isActive ? "Trading is Live" : "Trading is Stopped"}
                  </p>
                  {isActive && (
                    <span className="flex items-center gap-1 text-[10px] font-medium text-green-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                      Live
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {isActive
                    ? `Running · ${tradingStatus?.totalTradesExecuted ?? 0} trades executed`
                    : "Enable trading to let our algorithms execute orders on your account"}
                </p>
              </div>
            </div>

            {canTrade && (
              isActive ? (
                <button
                  onClick={handleDisable}
                  disabled={disableTrading.isPending}
                  className="shrink-0 flex items-center gap-2 px-4 py-2 bg-destructive/10 text-destructive border border-destructive/20 text-sm font-medium rounded-lg hover:bg-destructive/20 transition-colors disabled:opacity-50"
                >
                  <Square className="w-3.5 h-3.5" />
                  {disableTrading.isPending ? "Stopping…" : "Stop Trading"}
                </button>
              ) : (
                <button
                  onClick={handleEnable}
                  disabled={enableTrading.isPending}
                  className="shrink-0 flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  {enableTrading.isPending ? "Starting…" : "Enable Trading"}
                </button>
              )
            )}
          </div>
        </div>

        {!canTrade && (
          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4 mb-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-400 mb-2">Complete setup to enable trading</p>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    {hasApiKey
                      ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                      : <Circle className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
                    <span className={hasApiKey ? "text-foreground" : "text-muted-foreground"}>
                      Exchange API key connected
                      {!hasApiKey && (
                        <> — <Link href="/api-keys" className="text-primary hover:underline">connect now</Link></>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {isSubscribed
                      ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                      : <Circle className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
                    <span className={isSubscribed ? "text-foreground" : "text-muted-foreground"}>
                      Subscription active
                      {!isSubscribed && (
                        <> — <Link href="/subscription" className="text-primary hover:underline">subscribe now</Link></>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {hasApiKey && (
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-foreground mb-0.5">Trade size is set per account</h2>
                <p className="text-xs text-muted-foreground mb-3">
                  Each connected exchange account has its own quantity per signal — different exchanges use different units (Delta = contracts, Binance = base asset like 0.01 BTC) and your funding may differ per account.
                </p>
                <Link
                  href="/api-keys"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  Manage account quantities →
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
