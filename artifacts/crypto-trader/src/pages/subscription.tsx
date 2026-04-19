import {
  useGetSubscription,
  useCancelSubscription,
  getGetSubscriptionQueryKey,
  useGetStrategies,
  useSubscribeToStrategy,
  useUnsubscribeFromStrategy,
  getGetStrategiesQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Check, Clock, TrendingUp, IndianRupee, DollarSign, AlertTriangle, Lock, X, CreditCard, Tag, Loader2, KeyRound, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

interface ConnectedAccount {
  id: number;
  label: string | null;
  maskedApiKey: string;
  exchange: string;
}
interface AccountsListResponse {
  keys: ConnectedAccount[];
  used: number;
  limit: number;
  canAddMore: boolean;
}
interface SubscribedAccount {
  apiKeyId: number;
  label: string | null;
  maskedApiKey: string;
  exchange: string;
}
interface StrategyWithAccounts {
  id: number;
  name: string;
  description: string | null;
  tradingPair: string | null;
  timeframe: string | null;
  isSubscribed: boolean;
  subscribedAccounts: SubscribedAccount[];
}

interface EnabledGateway {
  name: string;
  displayName: string;
  category: string;
}

interface ApiPlan {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  priceMonthly: number;
  priceInr: number;
  durationDays: number;
  features: string[];
  maxTrades: number | null;
  isActive: boolean;
}

export default function SubscriptionPage() {
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState<"usd" | "inr">("usd");

  const [payingPlan, setPayingPlan] = useState<ApiPlan | null>(null);

  const { data: subscription } = useGetSubscription();
  const cancelSubscription = useCancelSubscription();
  const { data: strategies = [] } = useGetStrategies();
  const subscribeToStrategy = useSubscribeToStrategy();
  const unsubscribeFromStrategy = useUnsubscribeFromStrategy();

  const { data: plans = [], isLoading: plansLoading } = useQuery<ApiPlan[]>({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await fetch("/api/plans", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load plans");
      return res.json() as Promise<ApiPlan[]>;
    },
    staleTime: 60_000,
  });

  const handleCancel = () => {
    if (!confirm("Cancel your subscription? Trading will be disabled.")) return;
    cancelSubscription.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSubscriptionQueryKey() });
      },
    });
  };

  // Account picker — when user clicks Subscribe on a strategy, this stores the
  // strategy and opens the modal. The user picks one of their connected
  // exchange accounts to bind to that strategy.
  const [pickerForStrategy, setPickerForStrategy] = useState<{ id: number; name: string } | null>(null);

  const handleSubscribeStrategy = (strategy: { id: number; name: string }) => {
    setPickerForStrategy(strategy);
  };

  const handleUnsubscribeAccount = (strategyId: number, apiKeyId: number) => {
    unsubscribeFromStrategy.mutate(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { id: strategyId, params: { apiKeyId } } as any,
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetStrategiesQueryKey() }) }
    );
  };

  const isSubscribed = !!subscription?.isSubscribed;

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Plans & Strategies</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Subscribe to a plan to access automated trading strategies</p>
          </div>

          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <button
              onClick={() => setCurrency("usd")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors",
                currency === "usd"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <DollarSign className="w-3 h-3" />
              USD
            </button>
            <button
              onClick={() => setCurrency("inr")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors",
                currency === "inr"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <IndianRupee className="w-3 h-3" />
              INR
            </button>
          </div>
        </div>

        {isSubscribed && (
          <div className="bg-green-500/5 border border-green-500/20 rounded-lg p-4 mb-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-green-500/10 rounded flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 text-green-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Active subscription — <span className="capitalize">{subscription?.plan}</span> Plan
                </p>
                {subscription?.expiresAt && (
                  <p className="text-xs text-muted-foreground">
                    Expires {new Date(subscription.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={handleCancel}
              disabled={cancelSubscription.isPending}
              className="text-xs text-destructive border border-destructive/20 px-3 py-1.5 rounded hover:bg-destructive/10 transition-colors disabled:opacity-50 shrink-0"
            >
              {cancelSubscription.isPending ? "Cancelling..." : "Cancel plan"}
            </button>
          </div>
        )}

        {plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-card border border-border rounded-lg p-5 h-64 animate-pulse" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-10 text-center mb-8">
            <p className="text-sm text-muted-foreground">No plans available yet. Check back soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {plans.map((plan, idx) => {
              const isCurrent = isSubscribed && subscription?.plan === plan.slug;
              const isPopular = idx === Math.floor(plans.length / 2);
              const priceDisplay = currency === "inr" && plan.priceInr > 0
                ? `₹${plan.priceInr.toLocaleString("en-IN")}`
                : `$${plan.priceMonthly}`;
              const durationLabel = plan.durationDays === 30
                ? "month"
                : plan.durationDays === 7
                  ? "week"
                  : plan.durationDays === 365
                    ? "year"
                    : `${plan.durationDays} days`;

              return (
                <div
                  key={plan.id}
                  className={cn(
                    "bg-card border rounded-lg p-5 relative flex flex-col",
                    isPopular ? "border-primary/40" : "border-border",
                    isCurrent && "border-green-500/40"
                  )}
                >
                  {isPopular && (
                    <div className="absolute -top-px left-1/2 -translate-x-1/2">
                      <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2.5 py-0.5 rounded-b tracking-wider uppercase">
                        Popular
                      </span>
                    </div>
                  )}

                  <div className="mb-3">
                    <h3 className="text-sm font-semibold text-foreground">{plan.name}</h3>
                    {plan.description && (
                      <p className="text-[11px] text-muted-foreground mt-0.5">{plan.description}</p>
                    )}
                  </div>

                  <div className="mb-1">
                    <span className="text-3xl font-bold font-mono text-foreground">{priceDisplay}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {durationLabel} access
                  </p>

                  {plan.features.length > 0 && (
                    <ul className="space-y-2 mb-5 flex-1">
                      {plan.features.map(feature => (
                        <li key={feature} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto">
                    {isCurrent ? (
                      <div className="w-full py-2 text-center text-xs font-medium text-green-400 border border-green-500/20 rounded bg-green-500/5">
                        Current plan
                      </div>
                    ) : (
                      <button
                        onClick={() => setPayingPlan(plan)}
                        className={cn(
                          "w-full py-2 rounded text-xs font-medium transition-colors",
                          isPopular
                            ? "bg-primary text-primary-foreground hover:opacity-90"
                            : "border border-border text-foreground hover:border-primary/50 hover:text-primary"
                        )}
                      >
                        Subscribe for {priceDisplay}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mb-4">
          <h2 className="text-base font-semibold text-foreground mb-1">Trading Strategy</h2>
          <p className="text-xs text-muted-foreground">
            {isSubscribed
              ? "Review the strategy's performance and pick which connected account should run it"
              : "Subscribe to a plan above to unlock the trading strategy"}
          </p>
        </div>

        {!isSubscribed && (
          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4 mb-4 flex items-center gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <p className="text-xs text-amber-300">You need an active subscription to run the strategy.</p>
          </div>
        )}

        {strategies.length > 0 ? (
          <StrategyShowcase
            strategy={strategies[0] as unknown as StrategyWithAccounts}
            planActive={isSubscribed}
            onSubscribe={() => handleSubscribeStrategy({ id: strategies[0].id, name: strategies[0].name })}
            onStopAccount={(apiKeyId) => handleUnsubscribeAccount(strategies[0].id, apiKeyId)}
            unsubscribePending={unsubscribeFromStrategy.isPending}
          />
        ) : (
          <div className="border border-dashed border-border rounded-lg p-6 text-center">
            <TrendingUp className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No strategy available yet.</p>
          </div>
        )}
      </div>
      {payingPlan && (
        <PaymentModal
          plan={payingPlan}
          defaultCurrency={currency}
          onClose={() => setPayingPlan(null)}
        />
      )}
      {pickerForStrategy && (
        <AccountPickerModal
          strategy={pickerForStrategy}
          existingSubscribedKeyIds={
            new Set(
              ((strategies as unknown as StrategyWithAccounts[]).find(s => s.id === pickerForStrategy.id)
                ?.subscribedAccounts ?? []).map(a => a.apiKeyId),
            )
          }
          onClose={() => setPickerForStrategy(null)}
          onSubscribed={() => {
            setPickerForStrategy(null);
            queryClient.invalidateQueries({ queryKey: getGetStrategiesQueryKey() });
          }}
          subscribeMutation={subscribeToStrategy}
        />
      )}
    </AppLayout>
  );
}

interface StrategyPerformanceResponse {
  totalTrades: number;
  closedTrades?: number;
  openTrades?: number;
  winningTrades?: number;
  losingTrades?: number;
  winRate: number;
  totalPnl: number;
  averagePnl?: number;
  overridden?: boolean;
}

function StrategyShowcase({
  strategy,
  planActive,
  onSubscribe,
  onStopAccount,
  unsubscribePending,
}: {
  strategy: StrategyWithAccounts;
  planActive: boolean;
  onSubscribe: () => void;
  onStopAccount: (apiKeyId: number) => void;
  unsubscribePending: boolean;
}) {
  const { data: perf, isLoading: perfLoading } = useQuery<StrategyPerformanceResponse>({
    queryKey: ["strategy-performance", strategy.id],
    queryFn: async () => {
      const res = await fetch(`/api/strategy-performance/${strategy.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load strategy performance");
      return res.json() as Promise<StrategyPerformanceResponse>;
    },
  });

  const accounts = strategy.subscribedAccounts ?? [];
  const isActive = accounts.length > 0;

  const fmtMoney = (n: number) => {
    const sign = n >= 0 ? "+" : "-";
    return `${sign}$${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  const fmtPct = (n: number) => `${n.toFixed(1)}%`;

  return (
    <div className={cn(
      "bg-card border rounded-lg overflow-hidden",
      isActive ? "border-primary/30" : "border-border",
      !planActive && "opacity-60",
    )}>
      <div className="p-5 border-b border-border">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold text-foreground">{strategy.name}</h3>
              {isActive && (
                <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                  Active
                </span>
              )}
            </div>
            {strategy.description && (
              <p className="text-xs text-muted-foreground mt-1">{strategy.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
          {strategy.tradingPair && (
            <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3" />{strategy.tradingPair}</span>
          )}
          {strategy.timeframe && (
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{strategy.timeframe}</span>
          )}
        </div>
      </div>

      <div className="p-5 border-b border-border">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-3">Performance</p>
        {perfLoading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : perf ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <PerfStat label="Total P&L" value={fmtMoney(perf.totalPnl)} positive={perf.totalPnl >= 0} />
            <PerfStat label="Win Rate" value={fmtPct(perf.winRate)} />
            <PerfStat label="Total Trades" value={String(perf.totalTrades)} />
            <PerfStat label="Avg Trade" value={perf.averagePnl != null ? fmtMoney(perf.averagePnl) : "—"} positive={(perf.averagePnl ?? 0) >= 0} />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No performance data yet.</p>
        )}
      </div>

      {accounts.length > 0 && (
        <div className="p-5 border-b border-border">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-3">
            Running on {accounts.length} {accounts.length === 1 ? "account" : "accounts"}
          </p>
          <div className="space-y-2">
            {accounts.map(acc => (
              <div key={acc.apiKeyId} className="flex items-center justify-between gap-2 bg-muted/40 rounded px-3 py-2">
                <div className="min-w-0 flex items-center gap-2">
                  <KeyRound className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {acc.label || `Account ${acc.apiKeyId}`}
                    </p>
                    <p className="text-[11px] font-mono text-muted-foreground truncate">
                      {acc.maskedApiKey} · {acc.exchange}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onStopAccount(acc.apiKeyId)}
                  disabled={unsubscribePending}
                  title="Stop trading this strategy on this account"
                  className="text-[11px] text-destructive border border-destructive/20 px-2.5 py-1 rounded hover:bg-destructive/10 transition-colors disabled:opacity-50 shrink-0"
                >
                  Stop
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="p-5">
        <button
          onClick={planActive ? onSubscribe : undefined}
          disabled={!planActive}
          className={cn(
            "w-full py-2.5 text-sm rounded transition-colors disabled:opacity-50 flex items-center justify-center gap-2 font-medium",
            planActive
              ? "bg-primary text-primary-foreground hover:opacity-90"
              : "bg-muted text-muted-foreground cursor-not-allowed",
          )}
        >
          {!planActive && <Lock className="w-4 h-4" />}
          {!planActive
            ? "Plan required"
            : isActive
              ? <><Plus className="w-4 h-4" />Add another account</>
              : "Subscribe an account"}
        </button>
        {planActive && !isActive && (
          <p className="text-[11px] text-muted-foreground text-center mt-2">
            Pick which connected exchange account should run this strategy.
          </p>
        )}
      </div>
    </div>
  );
}

function PerfStat({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className="bg-muted/30 rounded p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
      <p className={cn(
        "text-base font-semibold",
        positive === undefined ? "text-foreground" : positive ? "text-emerald-400" : "text-destructive",
      )}>{value}</p>
    </div>
  );
}

function AccountPickerModal({
  strategy,
  existingSubscribedKeyIds,
  onClose,
  onSubscribed,
  subscribeMutation,
}: {
  strategy: { id: number; name: string };
  existingSubscribedKeyIds: Set<number>;
  onClose: () => void;
  onSubscribed: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  subscribeMutation: any;
}) {
  const { data: accountsData, isLoading } = useQuery<AccountsListResponse>({
    queryKey: ["api-keys-list"],
    queryFn: async () => {
      const res = await fetch("/api/api-keys/list", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load connected accounts");
      return res.json() as Promise<AccountsListResponse>;
    },
  });

  const [selectedKeyId, setSelectedKeyId] = useState<number | null>(null);
  const accounts = accountsData?.keys ?? [];
  const availableAccounts = accounts.filter(a => !existingSubscribedKeyIds.has(a.id));

  // Auto-select the first available account so the primary action is enabled
  // immediately when there's only one obvious choice.
  useEffect(() => {
    if (selectedKeyId == null && availableAccounts.length > 0) {
      setSelectedKeyId(availableAccounts[0].id);
    }
  }, [availableAccounts, selectedKeyId]);

  const handleConfirm = () => {
    if (selectedKeyId == null) return;
    subscribeMutation.mutate(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { id: strategy.id, data: { apiKeyId: selectedKeyId } } as any,
      {
        onSuccess: () => {
          toast.success(`Subscribed to ${strategy.name}`);
          onSubscribed();
        },
        onError: (e: Error) => {
          toast.error(e.message || "Failed to subscribe");
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-primary" />
              Choose an account
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Pick which connected exchange account should run <span className="text-foreground font-medium">{strategy.name}</span>.
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="border border-dashed border-border rounded-lg p-6 text-center">
              <p className="text-sm text-foreground mb-1">No connected accounts</p>
              <p className="text-xs text-muted-foreground mb-4">
                You need to connect an exchange account before you can subscribe to a strategy.
              </p>
              <Link
                href="/api-keys"
                className="inline-flex items-center gap-1.5 text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded hover:opacity-90"
              >
                <Plus className="w-3 h-3" />Connect an account
              </Link>
            </div>
          ) : availableAccounts.length === 0 ? (
            <div className="border border-dashed border-border rounded-lg p-6 text-center">
              <p className="text-sm text-foreground mb-1">All accounts already subscribed</p>
              <p className="text-xs text-muted-foreground">
                Every connected account is already running this strategy. Connect a new account or stop one of the existing subscriptions to add another.
              </p>
            </div>
          ) : (
            <>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Available accounts
              </p>
              <div className="space-y-2">
                {availableAccounts.map(acc => {
                  const selected = selectedKeyId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      onClick={() => setSelectedKeyId(acc.id)}
                      className={cn(
                        "w-full text-left flex items-center gap-3 px-3 py-2.5 rounded border transition-colors",
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40",
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center",
                        selected ? "border-primary" : "border-muted-foreground",
                      )}>
                        {selected && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">
                          {acc.label || `Account ${acc.id}`}
                        </p>
                        <p className="text-[11px] font-mono text-muted-foreground truncate">
                          {acc.maskedApiKey} · {acc.exchange}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {existingSubscribedKeyIds.size > 0 && (
                <p className="text-[11px] text-muted-foreground pt-1">
                  {existingSubscribedKeyIds.size} of your accounts {existingSubscribedKeyIds.size === 1 ? "is" : "are"} already running this strategy and {existingSubscribedKeyIds.size === 1 ? "isn’t" : "aren’t"} shown here.
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={onClose}
                  className="flex-1 py-2 text-xs border border-border rounded text-foreground hover:border-primary/40"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={selectedKeyId == null || subscribeMutation.isPending}
                  className="flex-1 py-2 text-xs bg-primary text-primary-foreground rounded hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {subscribeMutation.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                  Subscribe this account
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PaymentModal({
  plan,
  defaultCurrency,
  onClose,
}: {
  plan: ApiPlan;
  defaultCurrency: "usd" | "inr";
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState<"inr" | "usd">(defaultCurrency);
  const [gateway, setGateway] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [proofNotes, setProofNotes] = useState("");

  const { data: enabledGateways = [], isLoading: gwLoading } = useQuery<EnabledGateway[]>({
    queryKey: ["enabled-gateways"],
    queryFn: async () => {
      const res = await fetch("/api/payment-gateways/enabled", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load payment options");
      return res.json() as Promise<EnabledGateway[]>;
    },
    staleTime: 60_000,
  });

  const onlineGateways = enabledGateways;
  const selectedGateway = onlineGateways.find(g => g.name === gateway);

  // Auto-select first gateway when list loads
  useEffect(() => {
    if (onlineGateways.length > 0 && !gateway) {
      setGateway(onlineGateways[0].name);
    }
  }, [onlineGateways, gateway]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    finalAmount: number;
    description: string | null;
  } | null>(null);

  const baseAmount = currency === "inr" && plan.priceInr > 0 ? plan.priceInr : plan.priceMonthly;
  const symbol = currency === "inr" && plan.priceInr > 0 ? "₹" : "$";
  const baseLabel = `${symbol}${baseAmount.toLocaleString(currency === "inr" ? "en-IN" : "en-US")}`;
  const finalAmount = appliedCoupon ? appliedCoupon.finalAmount : baseAmount;
  const finalLabel = `${symbol}${finalAmount.toLocaleString(currency === "inr" ? "en-IN" : "en-US")}`;

  const validateCoupon = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code: couponInput.trim(), planId: plan.id, currency }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error((json as { error?: string }).error || "Invalid coupon");
      return json as { code: string; discountAmount: number; finalAmount: number; description: string | null };
    },
    onSuccess: (data) => {
      setAppliedCoupon(data);
      toast.success(`Coupon ${data.code} applied`);
    },
    onError: (e: Error) => {
      setAppliedCoupon(null);
      toast.error(e.message);
    },
  });

  // re-validate when currency changes
  const handleCurrencyChange = (c: "inr" | "usd") => {
    setCurrency(c);
    if (appliedCoupon) {
      setAppliedCoupon(null);
      setCouponInput("");
      toast.info("Re-apply coupon for new currency");
    }
  };

  const mutation = useMutation({
    mutationFn: async () => {
      // Try real online checkout first
      const checkoutRes = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: plan.id,
          gateway,
          currency,
          couponCode: appliedCoupon?.code,
        }),
      });

      if (checkoutRes.ok) {
        const data = await checkoutRes.json() as { redirectUrl?: string; invoiceNumber?: string };
        if (data.redirectUrl) {
          return { kind: "redirect" as const, url: data.redirectUrl };
        }
      }

      const checkoutErr = await checkoutRes.json().catch(() => ({})) as { error?: string };

      // If checkout isn't supported for this gateway, fall back to manual reference flow
      const isUnsupported = checkoutRes.status === 400 && /not yet wired up|missing API credentials/i.test(checkoutErr.error ?? "");
      if (!isUnsupported) {
        throw new Error(checkoutErr.error || "Failed to start payment");
      }

      const res = await fetch("/api/billing/offline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: plan.id,
          gateway,
          transactionId: transactionId.trim() || undefined,
          proofNotes: proofNotes.trim() || undefined,
          currency,
          couponCode: appliedCoupon?.code,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(err.error || "Failed to submit payment");
      }
      return { kind: "manual" as const };
    },
    onSuccess: (result) => {
      if (result.kind === "redirect") {
        toast.info("Redirecting to payment gateway...");
        window.location.href = result.url;
        return;
      }
      toast.success("Payment submitted — admin will verify and activate your plan shortly");
      queryClient.invalidateQueries({ queryKey: ["my-payments"] });
      queryClient.invalidateQueries({ queryKey: getGetSubscriptionQueryKey() });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              Complete Payment
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {plan.name} — {plan.durationDays} days access
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Currency */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Pay in</label>
            <div className="flex gap-2">
              {(["inr", "usd"] as const).map(c => (
                <button
                  key={c}
                  onClick={() => handleCurrencyChange(c)}
                  className={cn(
                    "flex-1 py-1.5 text-xs rounded border transition-colors flex items-center justify-center gap-1",
                    currency === c
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-input hover:border-primary/50"
                  )}
                >
                  {c === "inr" ? <><IndianRupee className="w-3 h-3" />INR</> : <><DollarSign className="w-3 h-3" />USD</>}
                </button>
              ))}
            </div>
          </div>

          {/* Coupon code */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5 flex items-center gap-1">
              <Tag className="w-3 h-3" />
              Coupon Code <span className="text-muted-foreground/60">(optional)</span>
            </label>
            {appliedCoupon ? (
              <div className="flex items-center justify-between bg-green-500/10 border border-green-500/30 rounded px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Check className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-green-400">{appliedCoupon.code}</p>
                    {appliedCoupon.description && (
                      <p className="text-[10px] text-muted-foreground truncate">{appliedCoupon.description}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => { setAppliedCoupon(null); setCouponInput(""); }}
                  className="text-xs text-muted-foreground hover:text-destructive shrink-0 ml-2"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={e => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="flex-1 text-sm bg-background border border-input rounded px-3 py-2 text-foreground uppercase font-mono placeholder:text-muted-foreground placeholder:normal-case placeholder:font-sans focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  onClick={() => validateCoupon.mutate()}
                  disabled={!couponInput.trim() || validateCoupon.isPending}
                  className="text-xs px-4 rounded bg-muted hover:bg-muted/80 text-foreground disabled:opacity-50 flex items-center gap-1"
                >
                  {validateCoupon.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Apply"}
                </button>
              </div>
            )}
          </div>

          {/* Amount summary */}
          <div className="bg-primary/5 border border-primary/20 rounded p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Plan price</span>
              <span className={cn("font-mono", appliedCoupon && "line-through text-muted-foreground")}>
                {baseLabel}
              </span>
            </div>
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-green-400">Discount ({appliedCoupon.code})</span>
                <span className="font-mono text-green-400">
                  -{symbol}{appliedCoupon.discountAmount.toLocaleString(currency === "inr" ? "en-IN" : "en-US")}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1.5 border-t border-primary/20">
              <span className="text-xs text-muted-foreground">Amount to pay</span>
              <span className="text-xl font-bold font-mono text-primary">{finalLabel}</span>
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Payment Method</label>
            {gwLoading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                <Loader2 className="w-3 h-3 animate-spin" /> Loading payment options…
              </div>
            ) : enabledGateways.length === 0 ? (
              <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded p-2.5">
                No payment methods are currently enabled. Please <Link href="/contact" className="underline">contact support</Link>.
              </div>
            ) : (
              <div className="space-y-1.5">
                {onlineGateways.map(g => (
                  <button
                    key={g.name}
                    type="button"
                    onClick={() => setGateway(g.name)}
                    className={cn(
                      "w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded border transition-colors",
                      gateway === g.name
                        ? "border-primary bg-primary/10"
                        : "border-input bg-background hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={cn(
                        "w-3 h-3 rounded-full border-2 shrink-0",
                        gateway === g.name ? "border-primary bg-primary" : "border-muted-foreground/40"
                      )} />
                      <span className="text-sm font-medium text-foreground truncate">{g.displayName}</span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 shrink-0">
                        {g.category === "crypto" ? "Crypto" : g.category === "india" ? "India" : "Online"}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Instructions */}
          {selectedGateway && (
            <div className="bg-blue-500/5 border border-blue-500/20 rounded p-3 text-xs text-muted-foreground space-y-1">
              <p className="text-foreground font-medium">Paying with {selectedGateway.displayName}</p>
              <p>
                Complete the {finalLabel} transfer using <strong className="text-foreground">{selectedGateway.displayName}</strong>,
                then enter the transaction reference below — admin will verify and activate your plan.
              </p>
              <p className="pt-1">
                Need help? <Link href="/contact" className="text-primary hover:underline">Contact us</Link>
              </p>
            </div>
          )}

          {/* Transaction ID */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">
              Transaction Hash / Reference
            </label>
            <input
              value={transactionId}
              onChange={e => setTransactionId(e.target.value)}
              placeholder="Tx hash, payment ID, or reference"
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">
              Additional Notes <span className="text-muted-foreground/60">(optional)</span>
            </label>
            <textarea
              value={proofNotes}
              onChange={e => setProofNotes(e.target.value)}
              placeholder="Any details to help admin verify your payment..."
              rows={2}
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">
            Cancel
          </button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="text-xs px-4 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
          >
            {mutation.isPending ? "Submitting..." : "Submit Payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
