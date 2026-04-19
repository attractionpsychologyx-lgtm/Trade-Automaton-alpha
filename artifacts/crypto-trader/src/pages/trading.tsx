import {
  useGetTradingStatus,
  useEnableTrading,
  useDisableTrading,
  useGetApiKey,
  useGetSubscription,
  getGetTradingStatusQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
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
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

interface TradeSettings {
  tradeQuantity: number;
  tradeMultiplier: number;
}

function TradeSettingsCard() {
  const [qty, setQty] = useState("1");
  const [mult, setMult] = useState("1");
  const [saved, setSaved] = useState(false);

  const { data, isLoading } = useQuery<TradeSettings>({
    queryKey: ["trade-settings"],
    queryFn: async () => {
      const res = await fetch("/api/user/trade-settings", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<TradeSettings>;
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (data) {
      setQty(data.tradeQuantity.toString());
      setMult(data.tradeMultiplier.toString());
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: async (body: TradeSettings) => {
      const res = await fetch("/api/user/trade-settings", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const qtyNum = parseFloat(qty) || 0;
  const multNum = parseInt(mult) || 1;
  const effective = qtyNum * multNum;
  const valid = qtyNum > 0 && multNum >= 1 && multNum <= 100;

  const handleSave = () => {
    if (!valid) return;
    mutation.mutate({ tradeQuantity: qtyNum, tradeMultiplier: multNum });
  };

  return (
    <div className="bg-card border border-border rounded-lg p-5 mb-5">
      <div className="flex items-center gap-2 mb-1">
        <SlidersHorizontal className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Trade Size Settings</h2>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Control exactly how much is traded per signal. Your quantity is multiplied by your multiplier on every order.
      </p>

      {isLoading ? (
        <div className="h-10 bg-muted/40 animate-pulse rounded-lg" />
      ) : (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
              Base Quantity
            </label>
            <input
              type="number"
              min="0.001"
              step="0.001"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-background border border-input rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="e.g. 0.01"
            />
            <p className="text-[10px] text-muted-foreground mt-1">Units per trade (e.g. 0.01 ETH, 1 BTC)</p>
          </div>

          <div className="flex items-center justify-center text-muted-foreground font-bold mt-5 hidden sm:flex">×</div>

          <div className="flex-1">
            <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
              Multiplier
            </label>
            <input
              type="number"
              min="1"
              max="100"
              step="1"
              value={mult}
              onChange={(e) => setMult(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-background border border-input rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="e.g. 5"
            />
            <p className="text-[10px] text-muted-foreground mt-1">Scale up (1 = no scaling, 5 = 5×)</p>
          </div>

          <div className="flex-1">
            <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
              Effective per Trade
            </label>
            <div className="px-3 py-2 bg-primary/5 border border-primary/20 rounded-lg">
              <p className="text-sm font-mono font-bold text-primary">{valid ? effective.toFixed(8).replace(/\.?0+$/, "") : "—"}</p>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Actual units placed per signal</p>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={!valid || mutation.isPending}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {mutation.isPending ? "Saving…" : "Save Settings"}
        </button>
        {saved && <span className="text-xs text-green-400">Settings saved!</span>}
        {mutation.isError && <span className="text-xs text-destructive">Failed to save. Try again.</span>}
      </div>
    </div>
  );
}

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

        <TradeSettingsCard />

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
