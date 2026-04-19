import type { Response } from "express";

export interface TradeNotification {
  type: "trade_executed";
  strategyName: string | null;
  symbol: string;
  action: string;
  status: "success" | "failed";
  quantity: string;
  timestamp: string;
}

const connections = new Map<number, Set<Response>>();

export function addConnection(userId: number, res: Response): void {
  if (!connections.has(userId)) {
    connections.set(userId, new Set());
  }
  connections.get(userId)!.add(res);
}

export function removeConnection(userId: number, res: Response): void {
  const userConns = connections.get(userId);
  if (userConns) {
    userConns.delete(res);
    if (userConns.size === 0) {
      connections.delete(userId);
    }
  }
}

export function pushNotification(userId: number, notification: TradeNotification): void {
  const userConns = connections.get(userId);
  if (!userConns || userConns.size === 0) return;

  const data = `data: ${JSON.stringify(notification)}\n\n`;
  for (const res of userConns) {
    try {
      res.write(data);
    } catch {
    }
  }
}
