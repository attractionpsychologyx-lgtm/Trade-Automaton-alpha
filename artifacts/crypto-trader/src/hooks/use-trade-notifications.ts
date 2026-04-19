import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { getGetDashboardSummaryQueryKey, getGetRecentActivityQueryKey } from "@workspace/api-client-react";

interface TradeNotification {
  type: "trade_executed";
  strategyName: string | null;
  symbol: string;
  action: string;
  status: "success" | "failed";
  quantity: string;
  timestamp: string;
}

export function useTradeNotifications(isAuthenticated: boolean) {
  const queryClient = useQueryClient();
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    const es = new EventSource("/api/notifications/stream", { withCredentials: true });
    esRef.current = es;

    es.onmessage = (event) => {
      try {
        const notification: TradeNotification = JSON.parse(event.data as string);

        if (notification.type === "trade_executed") {
          const label = notification.strategyName
            ? `${notification.strategyName}: `
            : "";
          const actionLabel = notification.action.toUpperCase();
          const title = `${label}${actionLabel} ${notification.symbol}`;
          const description = `${notification.status === "success" ? "Executed" : "Failed"} — ${notification.quantity} ${notification.symbol} ${notification.action === "buy" ? "bought" : "sold"}`;

          if (notification.status === "success") {
            toast.success(title, { description });
          } else {
            toast.error(title, { description });
          }

          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetRecentActivityQueryKey() });
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
        }
      } catch {
      }
    };

    es.onerror = () => {
      es.close();
      esRef.current = null;
    };

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [isAuthenticated, queryClient]);
}
