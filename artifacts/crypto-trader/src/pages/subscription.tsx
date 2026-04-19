import { useGetSubscription, useActivateSubscription, useCancelSubscription, getGetSubscriptionQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Check, CreditCard, Zap, Shield, Crown } from "lucide-react";
import { cn } from "@/lib/utils";

const plans = [
  {
    id: "basic",
    name: "Basic",
    price: "$29",
    period: "/month",
    icon: Zap,
    description: "Perfect for getting started",
    features: [
      "1 trading algorithm",
      "Up to 100 trades/month",
      "Basic webhook support",
      "Email support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$79",
    period: "/month",
    icon: Shield,
    description: "For serious traders",
    popular: true,
    features: [
      "All 4 algorithms",
      "Unlimited trades",
      "Priority webhook processing",
      "Advanced risk controls",
      "Priority support",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "$199",
    period: "/month",
    icon: Crown,
    description: "For professional trading desks",
    features: [
      "Custom algorithms",
      "Multi-account trading",
      "Dedicated infrastructure",
      "Custom risk rules",
      "24/7 dedicated support",
    ],
  },
];

export default function SubscriptionPage() {
  const queryClient = useQueryClient();
  const { data: subscription } = useGetSubscription();
  const activateSubscription = useActivateSubscription();
  const cancelSubscription = useCancelSubscription();

  const handleActivate = (plan: string) => {
    activateSubscription.mutate(
      { data: { plan: plan as "basic" | "pro" | "enterprise" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSubscriptionQueryKey() });
        },
      }
    );
  };

  const handleCancel = () => {
    if (!confirm("Cancel your subscription? Trading will be disabled.")) return;
    cancelSubscription.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSubscriptionQueryKey() });
      },
    });
  };

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">Subscription</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Choose a plan to enable automated trading</p>
        </div>

        {subscription?.isSubscribed && (
          <div className="bg-green-500/5 border border-green-500/20 rounded-lg p-4 mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-green-500/10 rounded flex items-center justify-center">
                <Check className="w-4 h-4 text-green-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Active subscription — <span className="capitalize">{subscription.plan}</span> Plan
                </p>
                {subscription.expiresAt && (
                  <p className="text-xs text-muted-foreground">
                    Renews {new Date(subscription.expiresAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={handleCancel}
              disabled={cancelSubscription.isPending}
              className="text-xs text-destructive border border-destructive/20 px-3 py-1.5 rounded hover:bg-destructive/10 transition-colors disabled:opacity-50"
            >
              {cancelSubscription.isPending ? "Cancelling..." : "Cancel plan"}
            </button>
          </div>
        )}

        <div className="mb-4 p-3 bg-muted/30 border border-border rounded text-xs text-muted-foreground flex items-center gap-2">
          <CreditCard className="w-3.5 h-3.5 shrink-0" />
          Demo mode: Subscription is simulated. No real payment is processed.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map(plan => {
            const Icon = plan.icon;
            const isCurrent = subscription?.isSubscribed && subscription.plan === plan.id;

            return (
              <div
                key={plan.id}
                className={cn(
                  "bg-card border rounded-lg p-5 relative",
                  plan.popular ? "border-primary/40" : "border-border",
                  isCurrent && "border-green-500/40"
                )}
              >
                {plan.popular && (
                  <div className="absolute -top-px left-1/2 -translate-x-1/2">
                    <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2.5 py-0.5 rounded-b tracking-wider uppercase">
                      Popular
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2.5 mb-3">
                  <div className={cn(
                    "w-8 h-8 rounded flex items-center justify-center",
                    plan.popular ? "bg-primary/10" : "bg-muted"
                  )}>
                    <Icon className={cn("w-4 h-4", plan.popular ? "text-primary" : "text-muted-foreground")} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{plan.name}</h3>
                    <p className="text-[11px] text-muted-foreground">{plan.description}</p>
                  </div>
                </div>

                <div className="mb-4">
                  <span className="text-2xl font-bold font-mono text-foreground">{plan.price}</span>
                  <span className="text-xs text-muted-foreground">{plan.period}</span>
                </div>

                <ul className="space-y-2 mb-5">
                  {plan.features.map(feature => (
                    <li key={feature} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <div className="w-full py-2 text-center text-xs font-medium text-green-400 border border-green-500/20 rounded bg-green-500/5">
                    Current plan
                  </div>
                ) : (
                  <button
                    onClick={() => handleActivate(plan.id)}
                    disabled={activateSubscription.isPending}
                    className={cn(
                      "w-full py-2 rounded text-xs font-medium transition-colors disabled:opacity-50",
                      plan.popular
                        ? "bg-primary text-primary-foreground hover:opacity-90"
                        : "border border-border text-foreground hover:border-primary/50 hover:text-primary"
                    )}
                  >
                    {activateSubscription.isPending ? "Activating..." : `Activate ${plan.name}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
