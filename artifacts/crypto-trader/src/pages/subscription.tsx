import {
  useGetSubscription,
  useCancelSubscription,
  getGetSubscriptionQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Check, Clock, IndianRupee, DollarSign, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Link } from "wouter";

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

  const { data: subscription } = useGetSubscription();
  const cancelSubscription = useCancelSubscription();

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

  const isSubscribed = !!subscription?.isSubscribed;

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Subscription Plans</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Pick a plan to unlock automated trading. Once active, head to{" "}
              <Link href="/strategies" className="text-primary hover:underline">Strategies</Link>{" "}
              to run a strategy on your accounts.
            </p>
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
                      <Link
                        href={`/checkout?planId=${plan.id}`}
                        className={cn(
                          "block w-full py-2 rounded text-xs font-medium transition-colors text-center",
                          isPopular
                            ? "bg-primary text-primary-foreground hover:opacity-90"
                            : "border border-border text-foreground hover:border-primary/50 hover:text-primary"
                        )}
                      >
                        Subscribe for {priceDisplay}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isSubscribed && (
          <div className="border border-border rounded-lg p-4 flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <TrendingUp className="w-5 h-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">Ready to trade?</p>
                <p className="text-xs text-muted-foreground">
                  Pick a strategy and run it on your connected exchange accounts.
                </p>
              </div>
            </div>
            <Link
              href="/strategies"
              className="text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded hover:opacity-90"
            >
              Go to Strategies
            </Link>
          </div>
        )}
      </div>
    </AppLayout>
  );
}


