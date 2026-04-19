import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type AdminUser } from "@/lib/admin-fetch";
import { Search, Trash2, ShieldCheck, ShieldOff, ToggleLeft, ToggleRight, Ban, BadgeCheck } from "lucide-react";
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

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [filtered, setFiltered] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  useEffect(() => {
    adminApi.getUsers()
      .then(data => { setUsers(data); setFiltered(data); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const q = query.toLowerCase();
    setFiltered(q ? users.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : users);
  }, [query, users]);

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
            <p className="text-sm text-muted-foreground mt-0.5">{users.length} registered accounts</p>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name or email…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-sm bg-card border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary w-64"
            />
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
                  return (
                    <tr key={user.id} className={cn("hover:bg-muted/20 transition-colors", user.isBanned && "opacity-60")}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary shrink-0">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-medium text-foreground">{user.name}</p>
                              {user.isAdmin && <ShieldCheck className="w-3.5 h-3.5 text-primary" />}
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
                          {user.isBanned && (
                            <span className="text-[11px] text-destructive font-medium">Banned</span>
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
                        <div className="flex items-center justify-end gap-1">
                          <button
                            title={user.isSubscribed ? "Remove subscription" : "Grant subscription"}
                            onClick={() => update(user.id, { isSubscribed: !user.isSubscribed })}
                            disabled={busy}
                            className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                          >
                            {user.isSubscribed
                              ? <BadgeCheck className="w-4 h-4 text-green-400" />
                              : <BadgeCheck className="w-4 h-4 text-muted-foreground" />}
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
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                      No users found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
