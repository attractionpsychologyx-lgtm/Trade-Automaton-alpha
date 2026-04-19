import { useState } from "react";
import { useGetWebhookLogs, getGetWebhookLogsQueryKey, useGetStrategies } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from "lucide-react";

export default function WebhookLogsPage() {
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [strategyId, setStrategyId] = useState<number | undefined>(undefined);
  const limit = 20;

  const params = { page, limit, ...(strategyId != null ? { strategyId } : {}) };

  const { data, isLoading } = useGetWebhookLogs(
    params,
    { query: { queryKey: getGetWebhookLogsQueryKey(params) } }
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
            <h1 className="text-xl font-semibold text-foreground">Webhook Logs</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {data ? `${data.total} TradingView signals received` : "Loading..."}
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
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-4"></th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Time</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Strategy</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Signal</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Symbol</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Users</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Trades</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Errors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground text-sm">
                      Loading...
                    </td>
                  </tr>
                )}
                {!isLoading && !data?.webhooks.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground text-sm">
                      No webhook signals yet. Configure TradingView to send signals to your webhook URL.
                    </td>
                  </tr>
                )}
                {data?.webhooks.map(webhook => (
                  <>
                    <tr
                      key={webhook.id}
                      className="hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => setExpanded(expanded === webhook.id ? null : webhook.id)}
                    >
                      <td className="px-4 py-3 text-muted-foreground">
                        {expanded === webhook.id
                          ? <ChevronUp className="w-3.5 h-3.5" />
                          : <ChevronDown className="w-3.5 h-3.5" />
                        }
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {new Date(webhook.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {webhook.strategyId && strategyMap[webhook.strategyId] ? (
                          <span className="px-1.5 py-0.5 bg-primary/10 text-primary rounded font-medium text-[10px]">
                            {strategyMap[webhook.strategyId]}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-[10px]">Legacy</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          "text-xs font-medium uppercase px-2 py-0.5 rounded",
                          webhook.action === "buy" ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"
                        )}>
                          {webhook.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-foreground text-xs">{webhook.symbol}</td>
                      <td className="px-4 py-3 text-xs text-foreground font-mono">
                        {webhook.price ? `$${webhook.price}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground font-mono">{webhook.usersProcessed}</td>
                      <td className="px-4 py-3 text-xs text-green-400 font-mono">{webhook.tradesExecuted}</td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          "text-xs font-mono",
                          webhook.errors > 0 ? "text-destructive" : "text-muted-foreground"
                        )}>
                          {webhook.errors}
                        </span>
                      </td>
                    </tr>
                    {expanded === webhook.id && (
                      <tr key={`${webhook.id}-expanded`} className="bg-muted/10">
                        <td colSpan={9} className="px-4 py-3">
                          <div className="mb-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">Raw Payload</div>
                          <pre className="text-xs font-mono text-foreground bg-background border border-border rounded p-3 overflow-x-auto whitespace-pre-wrap">
                            {JSON.stringify(JSON.parse(webhook.rawPayload), null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </>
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
