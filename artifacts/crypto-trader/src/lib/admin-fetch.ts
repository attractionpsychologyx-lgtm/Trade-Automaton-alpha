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
};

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
