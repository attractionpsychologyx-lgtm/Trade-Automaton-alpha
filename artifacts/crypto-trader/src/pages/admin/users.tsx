import { Fragment, useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type AdminUser, type CreateUserInput, type Plan, type AdminAccountSummary } from "@/lib/admin-fetch";
import { Search, Trash2, ShieldCheck, ShieldOff, ToggleLeft, ToggleRight, Ban, BadgeCheck, Plus, X, Eye, EyeOff, Mail, MailCheck, Pencil, CheckCircle2, ChevronDown, ChevronRight, Wallet, BarChart3, Loader2 } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from "recharts";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";

function Badge({ active, trueLabel, falseLabel }: { active: boolean; trueLabel: string; falseLabel: string }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium",
      active ? "bg-green-500/10 text-green-400" : "bg-muted text-muted-foreground"
    )}>
      <span className={cn("w-1.5 h-1.5 rounded-full", active ? "bg-green-400" : "bg-muted-foreground")} />
      {active ? trueLabel : falseLabel}
    </span>
  );
}

function CreateUserModal({
  plans,
  onSave,
  onClose,
}: {
  plans: Plan[];
  onSave: (data: CreateUserInput) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<CreateUserInput>({
    name: "",
    email: "",
    password: "",
    isSubscribed: false,
    subscriptionPlan: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave({
        ...form,
        subscriptionPlan: form.isSubscribed && form.subscriptionPlan ? form.subscriptionPlan : undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Create User Account</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Full Name *</label>
            <input
              required
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="John Doe"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Email *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="user@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Password *</label>
            <div className="relative">
              <input
                required
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                className="w-full px-3 py-2 pr-9 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Min. 8 characters"
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword(p => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="border border-border rounded-lg p-3 space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isSubscribed"
                checked={form.isSubscribed}
                onChange={e => setForm(f => ({ ...f, isSubscribed: e.target.checked }))}
                className="rounded border-input"
              />
              <label htmlFor="isSubscribed" className="text-sm text-foreground font-medium">
                Grant subscription on creation
              </label>
            </div>

            {form.isSubscribed && plans.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Subscription Plan</label>
                <select
                  value={form.subscriptionPlan}
                  onChange={e => setForm(f => ({ ...f, subscriptionPlan: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">Select a plan…</option>
                  {plans.filter(p => p.isActive).map(p => (
                    <option key={p.id} value={p.slug}>{p.name} — ${p.priceMonthly}/mo</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 text-sm border border-border rounded hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saving ? "Creating…" : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditEmailModal({
  user,
  onSave,
  onClose,
}: {
  user: AdminUser;
  onSave: (email: string) => Promise<void>;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(user.email);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email === user.email) { onClose(); return; }
    setError("");
    setSaving(true);
    try {
      await onSave(email.toLowerCase().trim());
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update email");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-xl w-full max-w-sm shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Edit Email Address</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{user.name}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">New Email Address</label>
            <input
              required
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded px-3 py-2">
            Changing the email will reset their email verification status.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 text-sm border border-border rounded hover:bg-muted transition-colors">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 transition-opacity disabled:opacity-50">
              {saving ? "Saving…" : "Update Email"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const fmtMoney = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;
const fmtMonthShort = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleString("en-US", { month: "short" });
};

function MiniMonthlyChart({ data }: { data: AdminAccountSummary["monthly"] }) {
  if (data.every(d => d.trades === 0)) {
    return <p className="text-[11px] text-muted-foreground italic py-4 text-center">No trades in the last 6 months.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={120}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
        <XAxis dataKey="month" tickFormatter={fmtMonthShort} tick={{ fill: "#94a3b8", fontSize: 10 }} />
        <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => `$${v}`} />
        <Tooltip
          contentStyle={{ background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 4, fontSize: 11 }}
          formatter={(value: number, _name, props) => [
            `${fmtMoney(value)} · ${(props.payload as { trades: number }).trades} trades`,
            "P&L",
          ]}
          labelFormatter={fmtMonthShort}
        />
        <ReferenceLine y={0} stroke="#475569" />
        <Bar dataKey="pnl" radius={[3, 3, 0, 0]}>
          {data.map((m, i) => (
            <Cell key={i} fill={m.pnl >= 0 ? "#22c55e" : "#ef4444"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function UserAccountsPanel({ state }: { state: AdminAccountSummary[] | "loading" | { error: string } | undefined }) {
  if (!state || state === "loading") {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading accounts…
      </div>
    );
  }
  if ("error" in state) {
    return <p className="text-xs text-destructive">Could not load accounts: {state.error}</p>;
  }
  if (state.length === 0) {
    return <p className="text-xs text-muted-foreground italic py-2">This user has not connected any exchange accounts.</p>;
  }

  const totalPnl = state.reduce((s, a) => s + a.lifetime.totalPnl, 0);
  const totalTrades = state.reduce((s, a) => s + a.lifetime.closedTrades, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {state.length} connected account{state.length !== 1 ? "s" : ""}
        </p>
        <p className="text-[11px] text-muted-foreground">
          Total: <span className={totalPnl >= 0 ? "text-green-400" : "text-red-400"}>{fmtMoney(totalPnl)}</span> across {totalTrades} trades
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {state.map(acct => (
          <div key={acct.id} className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {acct.label || `Account #${acct.id}`}
                </p>
                <p className="text-[11px] text-muted-foreground font-mono truncate">
                  {acct.exchange} · {acct.maskedApiKey}
                </p>
              </div>
              <a
                href={`/accounts/${acct.id}/performance`}
                className="text-[11px] text-primary hover:underline flex items-center gap-1 shrink-0"
                title="Open detailed performance"
              >
                <BarChart3 className="w-3 h-3" /> Details
              </a>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="bg-muted/30 rounded p-2">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <Wallet className="w-3 h-3" /> Balance
                </div>
                <p className="text-xs font-semibold text-foreground mt-0.5 truncate" title={acct.balance.message}>
                  {acct.balance.available
                    ? acct.balance.display
                    : <span className="text-muted-foreground">{acct.balance.message}</span>}
                </p>
              </div>
              <div className="bg-muted/30 rounded p-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total P&L</p>
                <p className={cn("text-xs font-semibold mt-0.5", acct.lifetime.totalPnl >= 0 ? "text-green-400" : "text-red-400")}>
                  {fmtMoney(acct.lifetime.totalPnl)}
                </p>
              </div>
              <div className="bg-muted/30 rounded p-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Win Rate</p>
                <p className="text-xs font-semibold text-foreground mt-0.5">
                  {acct.lifetime.winRate.toFixed(1)}%
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {acct.lifetime.wins}W / {acct.lifetime.losses}L · {acct.lifetime.closedTrades} closed
                </p>
              </div>
            </div>

            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Last 6 months</p>
            <MiniMonthlyChart data={acct.monthly} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [filtered, setFiltered] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editingEmailUser, setEditingEmailUser] = useState<AdminUser | null>(null);
  const [emailActionMsg, setEmailActionMsg] = useState<{ id: number; msg: string } | null>(null);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [accountsByUser, setAccountsByUser] = useState<Record<number, AdminAccountSummary[] | "loading" | { error: string }>>({});

  const toggleExpand = async (userId: number) => {
    const isOpen = !!expanded[userId];
    setExpanded(prev => ({ ...prev, [userId]: !isOpen }));
    if (isOpen) return;
    if (accountsByUser[userId] && !(accountsByUser[userId] as { error?: string }).error) return;
    setAccountsByUser(prev => ({ ...prev, [userId]: "loading" }));
    try {
      const res = await adminApi.getUserAccounts(userId);
      setAccountsByUser(prev => ({ ...prev, [userId]: res.accounts }));
    } catch (e: unknown) {
      setAccountsByUser(prev => ({ ...prev, [userId]: { error: e instanceof Error ? e.message : "Failed" } }));
    }
  };

  useEffect(() => {
    Promise.all([adminApi.getUsers(), adminApi.getPlans()])
      .then(([usersData, plansData]) => {
        setUsers(usersData);
        setFiltered(usersData);
        setPlans(plansData);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const q = query.toLowerCase();
    setFiltered(q ? users.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : users);
  }, [query, users]);

  const handleCreate = async (data: CreateUserInput) => {
    const created = await adminApi.createUser(data);
    setUsers(prev => [created, ...prev]);
  };

  const handleUpdateEmail = async (id: number, email: string) => {
    const updated = await adminApi.updateUserEmail(id, email);
    setUsers(prev => prev.map(u => u.id === id ? { ...u, ...updated } : u));
  };

  const handleVerifyEmail = async (id: number) => {
    setActionLoading(id);
    try {
      await adminApi.verifyUserEmail(id);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, isEmailVerified: true } : u));
      setEmailActionMsg({ id, msg: "Email verified!" });
      setTimeout(() => setEmailActionMsg(null), 3000);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResendVerification = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await adminApi.resendUserVerification(id);
      setEmailActionMsg({ id, msg: res.message });
      setTimeout(() => setEmailActionMsg(null), 4000);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setActionLoading(null);
    }
  };

  const update = async (id: number, patch: Partial<AdminUser>) => {
    setActionLoading(id);
    try {
      const updated = await adminApi.updateUser(id, patch);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, ...updated } : u));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Update failed");
    } finally {
      setActionLoading(null);
    }
  };

  const deleteUser = async (id: number) => {
    setActionLoading(id);
    try {
      await adminApi.deleteUser(id);
      setUsers(prev => prev.filter(u => u.id !== id));
      setDeleteConfirm(null);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <AdminLayout>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Users</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{users.length} account{users.length !== 1 ? "s" : ""} on the platform</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search name or email…"
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-sm bg-card border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary w-56"
              />
            </div>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" />
              Create User
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-4 mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="w-8 px-2"></th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">User</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Plan</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Joined</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(user => {
                  const isSelf = user.id === me?.id;
                  const busy = actionLoading === user.id;
                  const isExpanded = !!expanded[user.id];
                  const acctState = accountsByUser[user.id];
                  return (
                    <Fragment key={user.id}>
                    <tr className={cn("hover:bg-muted/20 transition-colors", user.isBanned && "opacity-60")}>
                      <td className="px-2 py-3 align-top">
                        <button
                          onClick={() => toggleExpand(user.id)}
                          className="p-1 rounded hover:bg-muted transition-colors"
                          title={isExpanded ? "Hide accounts" : "Show connected accounts & performance"}
                        >
                          {isExpanded
                            ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary shrink-0">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-medium text-foreground">{user.name}</p>
                              {user.isAdmin && <span title="Admin"><ShieldCheck className="w-3.5 h-3.5 text-primary" /></span>}
                              {isSelf && <span className="text-[10px] text-muted-foreground">(you)</span>}
                            </div>
                            <p className="text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <Badge active={user.isSubscribed} trueLabel="Subscribed" falseLabel="Free" />
                          <Badge active={user.tradingEnabled} trueLabel="Trading" falseLabel="Inactive" />
                          <Badge active={user.isEmailVerified} trueLabel="Email ✓" falseLabel="Unverified" />
                          {user.isBanned && (
                            <span className="text-[11px] text-destructive font-medium">Banned</span>
                          )}
                          {emailActionMsg?.id === user.id && (
                            <span className="text-[11px] text-green-400 font-medium">{emailActionMsg.msg}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {user.subscriptionPlan || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <button
                            title="Edit email address"
                            onClick={() => setEditingEmailUser(user)}
                            disabled={busy}
                            className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                          >
                            <Pencil className="w-4 h-4 text-muted-foreground" />
                          </button>
                          {!user.isEmailVerified && (
                            <button
                              title="Manually mark email as verified"
                              onClick={() => handleVerifyEmail(user.id)}
                              disabled={busy}
                              className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                            >
                              <CheckCircle2 className="w-4 h-4 text-amber-400" />
                            </button>
                          )}
                          {!user.isEmailVerified && (
                            <button
                              title="Resend verification email"
                              onClick={() => handleResendVerification(user.id)}
                              disabled={busy}
                              className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                            >
                              <Mail className="w-4 h-4 text-muted-foreground" />
                            </button>
                          )}
                          {user.isEmailVerified && (
                            <span title="Email verified"><MailCheck className="w-4 h-4 text-green-400 mx-1.5" /></span>
                          )}
                          <button
                            title={user.isSubscribed ? "Remove subscription" : "Grant subscription"}
                            onClick={() => update(user.id, { isSubscribed: !user.isSubscribed })}
                            disabled={busy}
                            className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                          >
                            <BadgeCheck className={cn("w-4 h-4", user.isSubscribed ? "text-green-400" : "text-muted-foreground")} />
                          </button>
                          <button
                            title={user.tradingEnabled ? "Disable trading" : "Enable trading"}
                            onClick={() => update(user.id, { tradingEnabled: !user.tradingEnabled })}
                            disabled={busy}
                            className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                          >
                            {user.tradingEnabled
                              ? <ToggleRight className="w-4 h-4 text-primary" />
                              : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                          </button>
                          {!isSelf && (
                            <button
                              title={user.isBanned ? "Unban user" : "Ban user"}
                              onClick={() => update(user.id, { isBanned: !user.isBanned })}
                              disabled={busy}
                              className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                            >
                              {user.isBanned
                                ? <ShieldOff className="w-4 h-4 text-destructive" />
                                : <Ban className="w-4 h-4 text-muted-foreground" />}
                            </button>
                          )}
                          {!isSelf && (
                            deleteConfirm === user.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => deleteUser(user.id)}
                                  disabled={busy}
                                  className="px-2 py-1 text-[11px] bg-destructive text-white rounded font-medium disabled:opacity-40"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setDeleteConfirm(null)}
                                  className="px-2 py-1 text-[11px] border border-border rounded"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                title="Delete user"
                                onClick={() => setDeleteConfirm(user.id)}
                                disabled={busy}
                                className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                              >
                                <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive transition-colors" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-muted/10">
                        <td colSpan={6} className="px-4 py-4">
                          <UserAccountsPanel state={acctState} />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center">
                      <p className="text-sm text-muted-foreground mb-3">No users found</p>
                      <button
                        onClick={() => setShowCreate(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90"
                      >
                        <Plus className="w-4 h-4" />
                        Create first user
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <CreateUserModal
          plans={plans}
          onSave={handleCreate}
          onClose={() => setShowCreate(false)}
        />
      )}

      {editingEmailUser && (
        <EditEmailModal
          user={editingEmailUser}
          onSave={(email) => handleUpdateEmail(editingEmailUser.id, email)}
          onClose={() => setEditingEmailUser(null)}
        />
      )}
    </AdminLayout>
  );
}
