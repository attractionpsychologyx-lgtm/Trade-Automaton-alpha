import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { TrendingUp, TrendingDown, ChevronRight, BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Item {
  strategy: { id: number; name: string; slug: string; tradingPair: string | null; isActive: boolean };
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  winRate: number;
  totalPnl: number;
}

const fmtMoney = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(4)}`;

/**
 * "Strategy Performance" section embedded into the user dashboard.
 * Lists every strategy the user is subscribed to with key metrics +
 * a link into the dedicated detail page.
 */
export function StrategyPerformanceCards() {
  const { data, isLoading, isError } = useQuery<{ items: Item[] }>({
    queryKey: ["strategy-performance", "list"],
    queryFn: async () => {
      const r = await fetch("/api/strategy-performance");
      if (!r.ok) throw new Error(`Failed: ${r.status}`);
      return r.json();
    },
  });

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Strategy Performance</h2>
        </div>
        <p className="text-[11px] text-muted-foreground">based on your closed trades</p>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 border border-border bg-card rounded-xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="border border-red-500/30 bg-red-500/5 rounded-xl p-4 text-xs text-red-300">
          Failed to load performance.
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="border border-border bg-card rounded-xl p-6 text-center">
          <p className="text-xs text-muted-foreground mb-2">You're not subscribed to any strategies yet.</p>
          <Link href="/trading" className="text-xs text-primary hover:underline">Browse strategies →</Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.items.map((it) => {
            const pnlTone = it.totalPnl > 0 ? "text-green-400" : it.totalPnl < 0 ? "text-red-400" : "text-muted-foreground";
            const Icon = it.totalPnl >= 0 ? TrendingUp : TrendingDown;
            return (
              <Link
                key={it.strategy.id}
                href={`/strategies/${it.strategy.id}/performance`}
                className="block border border-border bg-card rounded-xl p-4 hover:border-primary/40 transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{it.strategy.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {it.strategy.tradingPair ?? "—"}
                      {!it.strategy.isActive && <span className="ml-1.5 text-amber-400">· paused</span>}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>

                <div className="flex items-baseline gap-1 mb-3">
                  <Icon className={cn("w-4 h-4", pnlTone)} />
                  <span className={cn("text-lg font-bold", pnlTone)}>{fmtMoney(it.totalPnl)}</span>
                  <span className="text-[10px] text-muted-foreground ml-1">total P&L</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Trades</p>
                    <p className="text-xs font-semibold text-foreground">{it.totalTrades}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Win Rate</p>
                    <p className="text-xs font-semibold text-foreground">
                      {it.closedTrades > 0 ? `${it.winRate.toFixed(0)}%` : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Open</p>
                    <p className="text-xs font-semibold text-foreground">{it.openTrades}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
