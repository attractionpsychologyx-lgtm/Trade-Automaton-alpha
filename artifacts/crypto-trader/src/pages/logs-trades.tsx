import { useState } from "react";
import { useGetTradeLogs, getGetTradeLogsQueryKey, useGetStrategies } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";

export default function TradeLogsPage() {
  const [page, setPage] = useState(1);
  const [strategyId, setStrategyId] = useState<number | undefined>(undefined);
  const limit = 20;

  const params = { page, limit, ...(strategyId != null ? { strategyId } : {}) };

  const { data, isLoading } = useGetTradeLogs(
    params,
    { query: { queryKey: getGetTradeLogsQueryKey(params) } }
  );
  const { data: strategies = [] } = useGetStrategies();

  const strategyMap = Object.fromEntries(strategies.map(s => [s.id, s.name]));
  const totalPages = data ? Math.ceil(data.total / limit) : 1;

  function handleStrategyChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value;
    setStrategyId(val === "" ? undefined : Number(val));
    setPage(1);
  }

  return (
    <AppLayout>
      <div className="p-6">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Trade Logs</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {data ? `${data.total} total trades` : "Loading..."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="strategy-filter" className="text-xs text-muted-foreground whitespace-nowrap">
              Filter by strategy
            </label>
            <select
              id="strategy-filter"
              value={strategyId ?? ""}
              onChange={handleStrategyChange}
              className="text-xs bg-card border border-border rounded px-2 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">All strategies</option>
              {strategies.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Time</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Strategy</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Symbol</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Action</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Quantity</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Algorithm</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground text-sm">
                      Loading...
                    </td>
                  </tr>
                )}
                {!isLoading && !data?.trades.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground text-sm">
                      No trades yet. Start trading to see logs here.
                    </td>
                  </tr>
                )}
                {data?.trades.map(trade => (
                  <tr key={trade.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {new Date(trade.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {trade.strategyId && strategyMap[trade.strategyId] ? (
                        <span className="px-1.5 py-0.5 bg-primary/10 text-primary rounded font-medium text-[10px]">
                          {strategyMap[trade.strategyId]}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-foreground text-xs">{trade.symbol}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {trade.action === "buy" ? (
                          <TrendingUp className="w-3.5 h-3.5 text-green-400" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5 text-red-400" />
                        )}
                        <span className={cn(
                          "text-xs font-medium uppercase",
                          trade.action === "buy" ? "text-green-400" : "text-red-400"
                        )}>
                          {trade.action}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground font-mono">{trade.quantity}</td>
                    <td className="px-4 py-3 text-xs text-foreground font-mono">
                      {trade.price ? `$${trade.price}` : "Market"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {trade.algorithm || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "inline-block text-[10px] px-1.5 py-0.5 rounded font-medium",
                        trade.status === "success" ? "bg-green-500/10 text-green-400" :
                        trade.status === "failed" ? "bg-destructive/10 text-destructive" :
                        "bg-muted text-muted-foreground"
                      )}>
                        {trade.status}
                      </span>
                      {trade.errorMessage && (
                        <span title={trade.errorMessage} className="ml-1 text-[10px] text-muted-foreground cursor-help underline decoration-dotted">
                          error
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
