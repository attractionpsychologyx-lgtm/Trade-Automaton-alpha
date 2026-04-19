import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type AdminStats } from "@/lib/admin-fetch";
import { Users, TrendingUp, CreditCard, Webhook, Key, CheckCircle2, BarChart2, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

function StatCard({ label, value, icon: Icon, accent, sublabel }: {
  label: string;
  value: number;
  icon: React.ElementType;
  accent?: boolean;
  sublabel?: string;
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
      <p className={cn("text-2xl font-bold font-mono", accent ? "text-primary" : "text-foreground")}>{value.toLocaleString()}</p>
      {sublabel && <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>}
    </div>
  );
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi.getStats()
      .then(setStats)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout>
      <div className="p-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">Admin Overview</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Platform health and activity at a glance</p>
        </div>

        {loading && (
          <div className="flex items-center justify-center h-40">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-4">
            {error}
          </div>
        )}

        {stats && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              <StatCard label="Total Users" value={stats.totalUsers} icon={Users} />
              <StatCard label="Subscribed" value={stats.subscribedUsers} icon={CreditCard} accent />
              <StatCard label="Active Traders" value={stats.activeTraders} icon={TrendingUp} />
              <StatCard label="Exchange Keys" value={stats.connectedExchangeKeys} icon={Key} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <StatCard label="Total Trades" value={stats.totalTrades} icon={BarChart2} />
              <StatCard
                label="Successful Trades"
                value={stats.successfulTrades}
                icon={CheckCircle2}
                sublabel={stats.totalTrades > 0 ? `${Math.round((stats.successfulTrades / stats.totalTrades) * 100)}% success rate` : "No trades yet"}
                accent
              />
              <StatCard label="Webhooks Received" value={stats.totalWebhooks} icon={Webhook} />
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Activity className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">User Breakdown</h3>
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Total registered users", value: stats.totalUsers },
                    { label: "With active subscription", value: stats.subscribedUsers },
                    { label: "Currently trading", value: stats.activeTraders },
                    { label: "Exchange keys connected", value: stats.connectedExchangeKeys },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-mono font-medium text-foreground">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart2 className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">Trade Performance</h3>
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Total trades executed", value: stats.totalTrades },
                    { label: "Successful trades", value: stats.successfulTrades },
                    { label: "Failed trades", value: stats.totalTrades - stats.successfulTrades },
                    { label: "TradingView signals received", value: stats.totalWebhooks },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-mono font-medium text-foreground">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
