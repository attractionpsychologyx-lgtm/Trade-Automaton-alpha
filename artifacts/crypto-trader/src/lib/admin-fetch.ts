const BASE = "/api";

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((err as { message?: string }).message || res.statusText);
  }
  return res.json() as Promise<T>;
}

export const adminApi = {
  getStats: () => adminFetch<AdminStats>("/admin/stats"),
  getUsers: () => adminFetch<AdminUser[]>("/admin/users"),
  createUser: (data: CreateUserInput) =>
    adminFetch<AdminUser>("/admin/users", { method: "POST", body: JSON.stringify(data) }),
  updateUser: (id: number, data: Partial<AdminUser>) =>
    adminFetch<AdminUser>(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  updateUserEmail: (id: number, email: string) =>
    adminFetch<AdminUser>(`/admin/users/${id}/email`, { method: "PATCH", body: JSON.stringify({ email }) }),
  verifyUserEmail: (id: number) =>
    adminFetch<{ success: boolean }>(`/admin/users/${id}/verify-email`, { method: "POST" }),
  resendUserVerification: (id: number) =>
    adminFetch<{ message: string }>(`/admin/users/${id}/resend-verification`, { method: "POST" }),
  deleteUser: (id: number) =>
    adminFetch<{ success: boolean }>(`/admin/users/${id}`, { method: "DELETE" }),
  getPlans: () => adminFetch<Plan[]>("/admin/plans"),
  createPlan: (data: PlanInput) =>
    adminFetch<Plan>("/admin/plans", { method: "POST", body: JSON.stringify(data) }),
  updatePlan: (id: number, data: Partial<PlanInput>) =>
    adminFetch<Plan>(`/admin/plans/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deletePlan: (id: number) =>
    adminFetch<{ success: boolean }>(`/admin/plans/${id}`, { method: "DELETE" }),
  getStrategy: () => adminFetch<StrategySettings>("/admin/strategy"),
  updateStrategy: (data: Partial<StrategySettings>) =>
    adminFetch<StrategySettings>("/admin/strategy", { method: "PATCH", body: JSON.stringify(data) }),
  getStrategies: () => adminFetch<Strategy[]>("/admin/strategies"),
  createStrategy: (data: StrategyInput) =>
    adminFetch<Strategy>("/admin/strategies", { method: "POST", body: JSON.stringify(data) }),
  updateStrategy2: (id: number, data: Partial<StrategyInput>) =>
    adminFetch<Strategy>(`/admin/strategies/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteStrategy: (id: number) =>
    adminFetch<{ success: boolean }>(`/admin/strategies/${id}`, { method: "DELETE" }),
  regenerateSecret: (id: number) =>
    adminFetch<Strategy>(`/admin/strategies/${id}/regenerate-secret`, { method: "POST" }),
  getPaymentGateways: () => adminFetch<PaymentGateway[]>("/admin/payment-gateways"),
  updatePaymentGateway: (name: string, data: Partial<PaymentGatewayInput>) =>
    adminFetch<PaymentGateway>(`/admin/payment-gateways/${name}`, { method: "PATCH", body: JSON.stringify(data) }),
  getEmailSettings: () => adminFetch<EmailSettings>("/admin/email-settings"),
  updateEmailSettings: (data: Partial<EmailSettingsInput>) =>
    adminFetch<EmailSettings>("/admin/email-settings", { method: "PATCH", body: JSON.stringify(data) }),
  testEmailSettings: (to: string) =>
    adminFetch<{ success: boolean; message: string }>("/admin/email-settings/test", { method: "POST", body: JSON.stringify({ to }) }),
  getUserAccounts: (userId: number) =>
    adminFetch<UserAccountsResponse>(`/admin/users/${userId}/accounts`),
};

export interface AdminAccountMonthly {
  month: string;
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
}

export interface AdminAccountSummary {
  id: number;
  label: string | null;
  exchange: string;
  maskedApiKey: string;
  createdAt: string;
  balance: { available: boolean; usd: number | null; display: string | null; message: string };
  lifetime: {
    totalTrades: number;
    closedTrades: number;
    wins: number;
    losses: number;
    totalPnl: number;
    winRate: number;
  };
  monthly: AdminAccountMonthly[];
}

export interface UserAccountsResponse {
  userId: number;
  accounts: AdminAccountSummary[];
}

export interface AdminStats {
  totalUsers: number;
  activeTraders: number;
  subscribedUsers: number;
  totalTrades: number;
  successfulTrades: number;
  totalWebhooks: number;
  connectedExchangeKeys: number;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  isSubscribed?: boolean;
  subscriptionPlan?: string;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  isBanned: boolean;
  isEmailVerified: boolean;
  isSubscribed: boolean;
  subscriptionPlan: string | null;
  tradingEnabled: boolean;
  createdAt: string;
}

export interface Plan {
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
  createdAt: string;
  updatedAt: string;
}

export interface PlanInput {
  name: string;
  slug: string;
  description?: string;
  priceMonthly: number;
  priceInr: number;
  durationDays: number;
  features: string[];
  maxTrades?: number | null;
  isActive?: boolean;
}

export interface StrategySettings {
  id: number;
  strategyName: string;
  description: string | null;
  tradingPairs: string[];
  defaultQuantity: string;
  isActive: boolean;
  updatedAt: string;
}

export interface Strategy {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  baseAsset: string | null;
  tradingPair: string | null;
  binanceSymbol: string | null;
  timeframe: string | null;
  defaultQuantity: string;
  webhookSecret: string;
  webhookUrl: string;
  isActive: boolean;
  // Admin-set "past performance" overrides. Stored nullably; the API surfaces
  // them in the strategy-performance endpoints when non-null.
  overrideTotalTrades: number | null;
  overrideClosedTrades: number | null;
  overrideWinningTrades: number | null;
  overrideLosingTrades: number | null;
  overrideWinRate: string | null;
  overrideTotalPnl: string | null;
  overrideAveragePnl: string | null;
  overrideBestTradePnl: string | null;
  overrideWorstTradePnl: string | null;
  overrideMaxDrawdown: string | null;
  overrideMaxDrawdownPercent: string | null;
  createdAt: string;
  updatedAt: string;
  subscriberCount: number;
  totalTrades: number;
  successRate: number | null;
}

export interface PaymentGateway {
  id: number;
  name: string;
  displayName: string;
  category: string;
  enabled: boolean;
  apiKey: string | null;
  apiSecret: string | null;
  webhookSecret: string | null;
  extraConfig: string | null;
  updatedAt: string;
}

export interface EmailSettings {
  id: number;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromEmail: string;
  fromName: string;
  enabled: boolean;
  updatedAt: string;
}

export interface EmailSettingsInput {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  password?: string;
  fromEmail?: string;
  fromName?: string;
  enabled?: boolean;
}

export interface PaymentGatewayInput {
  enabled?: boolean;
  apiKey?: string;
  apiSecret?: string;
  webhookSecret?: string;
  extraConfig?: string;
}

export interface StrategyInput {
  name: string;
  slug: string;
  description?: string;
  baseAsset?: string;
  tradingPair?: string;
  binanceSymbol?: string;
  timeframe?: string;
  defaultQuantity?: string;
  isActive?: boolean;
  // All overrides are optional. Send `null` to clear an override, a number/string
  // to set one, or omit the field to leave the existing value untouched.
  overrideTotalTrades?: number | null;
  overrideClosedTrades?: number | null;
  overrideWinningTrades?: number | null;
  overrideLosingTrades?: number | null;
  overrideWinRate?: string | number | null;
  overrideTotalPnl?: string | number | null;
  overrideAveragePnl?: string | number | null;
  overrideBestTradePnl?: string | number | null;
  overrideWorstTradePnl?: string | number | null;
  overrideMaxDrawdown?: string | number | null;
  overrideMaxDrawdownPercent?: string | number | null;
}
