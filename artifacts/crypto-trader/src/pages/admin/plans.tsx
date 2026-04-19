import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type Plan, type PlanInput } from "@/lib/admin-fetch";
import { Plus, Pencil, Trash2, X, Check, ToggleLeft, ToggleRight } from "lucide-react";
import { cn } from "@/lib/utils";

const emptyForm: PlanInput = {
  name: "",
  slug: "",
  description: "",
  priceMonthly: 0,
  priceInr: 0,
  durationDays: 30,
  features: [],
  maxTrades: null,
  isActive: true,
};

function PlanModal({
  plan,
  onSave,
  onClose,
}: {
  plan: Partial<PlanInput> | null;
  onSave: (data: PlanInput) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<PlanInput>(plan ? { ...emptyForm, ...plan } : emptyForm);
  const [featuresText, setFeaturesText] = useState((plan?.features || []).join("\n"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave({
        ...form,
        features: featuresText.split("\n").map(f => f.trim()).filter(Boolean),
        slug: form.slug || form.name.toLowerCase().replace(/\s+/g, "_"),
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">{plan?.name ? `Edit "${plan.name}"` : "Create Plan"}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Plan Name *</label>
              <input
                required
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Basic"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Slug</label>
              <input
                value={form.slug}
                onChange={e => setForm(f => ({ ...f, slug: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="basic"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Description</label>
            <input
              value={form.description || ""}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Brief plan description"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Price (USD $)</label>
              <input
                type="number"
                min={0}
                value={form.priceMonthly}
                onChange={e => setForm(f => ({ ...f, priceMonthly: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Price (INR ₹)</label>
              <input
                type="number"
                min={0}
                value={form.priceInr}
                onChange={e => setForm(f => ({ ...f, priceInr: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="4200"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Duration (days)</label>
              <input
                type="number"
                min={1}
                value={form.durationDays}
                onChange={e => setForm(f => ({ ...f, durationDays: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Max trades (optional)</label>
              <input
                type="number"
                min={0}
                value={form.maxTrades ?? ""}
                onChange={e => setForm(f => ({ ...f, maxTrades: e.target.value ? Number(e.target.value) : null }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Unlimited"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Features (one per line)</label>
            <textarea
              value={featuresText}
              onChange={e => setFeaturesText(e.target.value)}
              rows={4}
              className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              placeholder="Auto-trading&#10;Trade logs&#10;Email alerts"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={form.isActive}
              onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
              className="rounded border-input"
            />
            <label htmlFor="isActive" className="text-sm text-foreground">Plan is active (visible to users)</label>
          </div>

          <div className="flex gap-2 pt-2">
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
              {saving ? "Saving…" : "Save Plan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<{ open: boolean; plan: Plan | null }>({ open: false, plan: null });
  const planToInput = (p: Plan): Partial<PlanInput> => ({
    name: p.name, slug: p.slug, description: p.description ?? undefined,
    priceMonthly: p.priceMonthly, priceInr: p.priceInr, durationDays: p.durationDays,
    features: p.features, maxTrades: p.maxTrades, isActive: p.isActive,
  });
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  useEffect(() => {
    adminApi.getPlans()
      .then(setPlans)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (data: PlanInput) => {
    if (modal.plan) {
      const updated = await adminApi.updatePlan(modal.plan.id, data);
      setPlans(prev => prev.map(p => p.id === modal.plan!.id ? updated : p));
    } else {
      const created = await adminApi.createPlan(data);
      setPlans(prev => [...prev, created]);
    }
  };

  const handleDelete = async (id: number) => {
    setActionLoading(id);
    try {
      await adminApi.deletePlan(id);
      setPlans(prev => prev.filter(p => p.id !== id));
      setDeleteConfirm(null);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setActionLoading(null);
    }
  };

  const toggleActive = async (plan: Plan) => {
    setActionLoading(plan.id);
    try {
      const updated = await adminApi.updatePlan(plan.id, { isActive: !plan.isActive });
      setPlans(prev => prev.map(p => p.id === plan.id ? updated : p));
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Plans</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage subscription plans available to users</p>
          </div>
          <button
            onClick={() => setModal({ open: true, plan: null })}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Plan
          </button>
        </div>

        {error && <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-4 mb-4">{error}</div>}

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : plans.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-xl py-16 text-center">
            <p className="text-sm text-muted-foreground mb-3">No plans yet</p>
            <button
              onClick={() => setModal({ open: true, plan: null })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Create your first plan
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map(plan => (
              <div key={plan.id} className={cn(
                "bg-card border rounded-xl p-4 flex flex-col",
                plan.isActive ? "border-border" : "border-border opacity-60"
              )}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-semibold text-foreground">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground font-mono">{plan.slug}</p>
                  </div>
                  <span className={cn(
                    "text-[10px] px-2 py-0.5 rounded font-medium",
                    plan.isActive ? "bg-green-500/10 text-green-400" : "bg-muted text-muted-foreground"
                  )}>
                    {plan.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                {plan.description && (
                  <p className="text-xs text-muted-foreground mb-3">{plan.description}</p>
                )}

                <p className="text-2xl font-bold font-mono text-foreground mb-0.5">
                  ${plan.priceMonthly}
                  <span className="text-sm font-normal text-muted-foreground"> / {plan.durationDays} days</span>
                </p>
                {plan.priceInr > 0 && (
                  <p className="text-xs text-muted-foreground mb-1">₹{plan.priceInr.toLocaleString("en-IN")}</p>
                )}
                {plan.maxTrades !== null && (
                  <p className="text-xs text-muted-foreground mb-3">Up to {plan.maxTrades} trades/period</p>
                )}

                {plan.features.length > 0 && (
                  <ul className="space-y-1 mb-4 flex-1">
                    {plan.features.map(f => (
                      <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Check className="w-3 h-3 text-primary shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border">
                  <button
                    onClick={() => toggleActive(plan)}
                    disabled={actionLoading === plan.id}
                    className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                    title={plan.isActive ? "Deactivate" : "Activate"}
                  >
                    {plan.isActive
                      ? <ToggleRight className="w-4 h-4 text-primary" />
                      : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                  </button>
                  <button
                    onClick={() => setModal({ open: true, plan })}
                    className="p-1.5 rounded hover:bg-muted transition-colors"
                    title="Edit"
                    data-plan={plan.id}
                  >
                    <Pencil className="w-4 h-4 text-muted-foreground" />
                  </button>
                  {deleteConfirm === plan.id ? (
                    <div className="flex items-center gap-1 ml-auto">
                      <button onClick={() => handleDelete(plan.id)} disabled={actionLoading === plan.id} className="px-2 py-1 text-[11px] bg-destructive text-white rounded font-medium">Confirm</button>
                      <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1 text-[11px] border border-border rounded">Cancel</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeleteConfirm(plan.id)}
                      className="p-1.5 rounded hover:bg-muted transition-colors ml-auto"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive transition-colors" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal.open && (
        <PlanModal
          plan={modal.plan ? planToInput(modal.plan) : null}
          onSave={handleSave}
          onClose={() => setModal({ open: false, plan: null })}
        />
      )}
    </AdminLayout>
  );
}
