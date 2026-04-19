import {
  useGetSubscription,
  useGetStrategies,
  useSubscribeToStrategy,
  useUnsubscribeFromStrategy,
  useActivateStrategySubscription,
  getGetStrategiesQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import {
  Clock,
  TrendingUp,
  AlertTriangle,
  Lock,
  X,
  Loader2,
  KeyRound,
  Plus,
  BarChart3,
} from "lucide-react";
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
  pendingEntry?: boolean;
  pendingReason?: string | null;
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

export default function StrategiesPage() {
  const queryClient = useQueryClient();
  const { data: subscription } = useGetSubscription();
  const { data: strategies = [] } = useGetStrategies();
  const subscribeToStrategy = useSubscribeToStrategy();
  const unsubscribeFromStrategy = useUnsubscribeFromStrategy();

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

  const activateSub = useActivateStrategySubscription();
  const handleActivateAccount = (strategyId: number, apiKeyId: number) => {
    const ok = window.confirm(
      "Heads up — this strategy may already be in the middle of a trade. " +
      "Starting now means the very next signal will execute on your account, " +
      "and if it's an EXIT signal you'll end up with an opposite-direction position. " +
      "It's usually safer to wait for a fresh entry. Continue anyway?"
    );
    if (!ok) return;
    activateSub.mutate(
      { id: strategyId, data: { apiKeyId } },
      {
        onSuccess: () => {
          toast.success("Subscription activated — next signal will execute");
          queryClient.invalidateQueries({ queryKey: getGetStrategiesQueryKey() });
        },
        onError: (err: any) => toast.error(err?.message ?? "Failed to activate"),
      }
    );
  };

  const isSubscribed = !!subscription?.isSubscribed;
  const strategiesTyped = strategies as unknown as StrategyWithAccounts[];

  return (
    <AppLayout>
      <div className="p-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">Strategies</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Browse trading strategies, review their performance, and run them on your connected accounts
          </p>
        </div>

        {!isSubscribed && (
          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4 mb-6 flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <p className="text-xs text-amber-300">
                You need an active subscription plan to run strategies on your accounts.
              </p>
            </div>
            <Link
              href="/subscription"
              className="text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded hover:opacity-90"
            >
              View plans
            </Link>
          </div>
        )}

        {strategiesTyped.length > 0 ? (
          <div className="space-y-4">
            {strategiesTyped.map((s) => (
              <StrategyShowcase
                key={s.id}
                strategy={s}
                planActive={isSubscribed}
                onSubscribe={() => handleSubscribeStrategy({ id: s.id, name: s.name })}
                onStopAccount={(apiKeyId) => handleUnsubscribeAccount(s.id, apiKeyId)}
                onActivateAccount={(apiKeyId) => handleActivateAccount(s.id, apiKeyId)}
                unsubscribePending={unsubscribeFromStrategy.isPending}
                activatePending={activateSub.isPending}
              />
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-border rounded-lg p-10 text-center">
            <TrendingUp className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No strategies available yet.</p>
          </div>
        )}
      </div>

      {pickerForStrategy && (
        <AccountPickerModal
          strategy={pickerForStrategy}
          existingSubscribedKeyIds={
            new Set(
              (strategiesTyped.find((s) => s.id === pickerForStrategy.id)?.subscribedAccounts ?? []).map(
                (a) => a.apiKeyId,
              ),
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

function StrategyShowcase({
  strategy,
  planActive,
  onSubscribe,
  onStopAccount,
  onActivateAccount,
  unsubscribePending,
  activatePending,
}: {
  strategy: StrategyWithAccounts;
  planActive: boolean;
  onSubscribe: () => void;
  onStopAccount: (apiKeyId: number) => void;
  onActivateAccount: (apiKeyId: number) => void;
  unsubscribePending: boolean;
  activatePending: boolean;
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
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Performance</p>
          <Link
            href={`/strategies/${strategy.id}/performance`}
            className="text-[11px] text-primary hover:underline flex items-center gap-1"
          >
            <BarChart3 className="w-3 h-3" />View detailed charts
          </Link>
        </div>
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
              <div key={acc.apiKeyId} className={cn(
                "rounded px-3 py-2",
                acc.pendingEntry
                  ? "bg-amber-500/5 border border-amber-500/30"
                  : "bg-muted/40",
              )}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <KeyRound className={cn(
                      "w-3.5 h-3.5 shrink-0",
                      acc.pendingEntry ? "text-amber-400" : "text-primary",
                    )} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate">
                          {acc.label || `Account ${acc.apiKeyId}`}
                        </p>
                        {acc.pendingEntry && (
                          <span className="text-[10px] font-medium text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded uppercase tracking-wider">
                            Waiting
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-muted-foreground truncate">
                        {acc.maskedApiKey} · {acc.exchange}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {acc.pendingEntry && (
                      <button
                        onClick={() => onActivateAccount(acc.apiKeyId)}
                        disabled={activatePending}
                        title="Start executing signals on this account now"
                        className="text-[11px] text-amber-300 border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 rounded hover:bg-amber-500/20 transition-colors disabled:opacity-50"
                      >
                        Start now
                      </button>
                    )}
                    <button
                      onClick={() => onStopAccount(acc.apiKeyId)}
                      disabled={unsubscribePending}
                      title="Stop trading this strategy on this account"
                      className="text-[11px] text-destructive border border-destructive/20 px-2.5 py-1 rounded hover:bg-destructive/10 transition-colors disabled:opacity-50"
                    >
                      Stop
                    </button>
                  </div>
                </div>
                {acc.pendingEntry && (
                  <p className="text-[11px] text-amber-300/80 mt-2 ml-5.5 leading-snug">
                    <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5" />
                    {acc.pendingReason || "This strategy is mid-trade. Signals are paused so you don't end up on the wrong side. Click \"Start now\" only when you're ready (the next signal may be an exit, which would open an opposite-direction position)."}
                  </p>
                )}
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
              ? <><Plus className="w-4 h-4" />Run on another account</>
              : "Run on an account"}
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
          toast.success(`${strategy.name} is now running on this account`);
          onSubscribed();
        },
        onError: (e: Error) => {
          toast.error(e.message || "Failed to start strategy");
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
                You need to connect an exchange account before you can run a strategy.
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
              <p className="text-sm text-foreground mb-1">All accounts already running this strategy</p>
              <p className="text-xs text-muted-foreground">
                Every connected account is already running this strategy. Connect a new account or stop one of the existing ones to add another.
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
                  Run on this account
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
