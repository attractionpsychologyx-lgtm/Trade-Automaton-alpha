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
  Webhook,
  CheckCircle2,
  Circle,
  Zap,
  Shield,
  BarChart2,
} from "lucide-react";
import { cn } from "@/lib/utils";

const strategyFeatures = [
  {
    icon: Zap,
    title: "Real-Time Signals",
    description: "Orders are triggered the moment your TradingView strategy fires an alert — no delay.",
  },
  {
    icon: BarChart2,
    title: "Your Strategy, Your Rules",
    description: "Every entry and exit is decided by the strategy you built and tested in TradingView.",
  },
  {
    icon: Shield,
    title: "Secure Execution",
    description: "Your API keys are encrypted at rest. Only your exchange account receives orders.",
  },
];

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
            Your TradingView strategy signals execute automatically on your connected exchange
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
                    ? `Listening for TradingView signals · ${tradingStatus?.totalTradesExecuted ?? 0} trades executed`
                    : "Enable trading to execute signals from your TradingView strategy"}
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

        <div className="bg-card border border-border rounded-lg p-5 mb-5">
          <div className="flex items-center gap-2 mb-1">
            <Webhook className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">How It Works</h2>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Your TradingView strategy fires an alert → the signal hits the webhook → the order executes on your Delta Exchange account in real time.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {strategyFeatures.map(({ icon: Icon, title, description }) => (
              <div key={title} className="bg-background border border-border rounded-lg p-3">
                <div className="w-7 h-7 rounded bg-primary/10 flex items-center justify-center mb-2">
                  <Icon className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-xs font-semibold text-foreground mb-1">{title}</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <h2 className="text-sm font-semibold text-foreground mb-1">TradingView Alert Setup</h2>
          <p className="text-xs text-muted-foreground mb-3">
            In your TradingView strategy alert, set the <strong className="text-foreground">Webhook URL</strong> and paste the message body below. Replace values as needed.
          </p>
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-2">Alert message body (JSON)</p>
          <div className="bg-background border border-input rounded-lg px-4 py-3">
            <pre className="text-xs font-mono text-foreground whitespace-pre-wrap">{`{
  "secret": "YOUR_WEBHOOK_SECRET",
  "action": "{{strategy.order.action}}",
  "symbol": "{{ticker}}",
  "price": {{close}},
  "quantity": 1
}`}</pre>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            <code className="font-mono text-primary bg-primary/10 px-1 rounded">action</code> is filled automatically by TradingView as <code className="font-mono text-primary bg-primary/10 px-1 rounded">buy</code> or <code className="font-mono text-primary bg-primary/10 px-1 rounded">sell</code>. Set <code className="font-mono text-primary bg-primary/10 px-1 rounded">quantity</code> to the number of contracts per signal.
          </p>
        </div>
      </div>
    </AppLayout>
  );
}
