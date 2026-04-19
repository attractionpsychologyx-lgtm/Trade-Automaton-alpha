import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/layout/admin-layout";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Plus, Tag, Trash2, Edit3, X, Percent, IndianRupee, CheckCircle2, XCircle, Calendar, Users } from "lucide-react";

interface Coupon {
  id: number;
  code: string;
  description: string | null;
  discountType: "percent" | "fixed";
  discountValue: string;
  maxUses: number | null;
  usedCount: number;
  perUserLimit: number;
  minAmount: string | null;
  applicablePlanIds: number[] | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

interface ApiPlan {
  id: number;
  name: string;
  slug: string;
  isActive: boolean;
}

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

interface FormState {
  code: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: string;
  maxUses: string;
  perUserLimit: string;
  minAmount: string;
  applicablePlanIds: number[];
  expiresAt: string;
  isActive: boolean;
}

const emptyForm: FormState = {
  code: "",
  description: "",
  discountType: "percent",
  discountValue: "10",
  maxUses: "",
  perUserLimit: "1",
  minAmount: "",
  applicablePlanIds: [],
  expiresAt: "",
  isActive: true,
};

function CouponModal({
  editing,
  plans,
  onClose,
}: {
  editing: Coupon | null;
  plans: ApiPlan[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = !!editing;
  const [form, setForm] = useState<FormState>(editing ? {
    code: editing.code,
    description: editing.description ?? "",
    discountType: editing.discountType,
    discountValue: editing.discountValue,
    maxUses: editing.maxUses != null ? String(editing.maxUses) : "",
    perUserLimit: String(editing.perUserLimit),
    minAmount: editing.minAmount ?? "",
    applicablePlanIds: editing.applicablePlanIds ?? [],
    expiresAt: editing.expiresAt ? editing.expiresAt.slice(0, 10) : "",
    isActive: editing.isActive,
  } : emptyForm);

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: form.code,
        description: form.description.trim() || undefined,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        perUserLimit: Number(form.perUserLimit) || 1,
        minAmount: form.minAmount ? Number(form.minAmount) : null,
        applicablePlanIds: form.applicablePlanIds,
        expiresAt: form.expiresAt || null,
        isActive: form.isActive,
      };
      const url = isEdit ? `/api/admin/coupons/${editing!.id}` : `/api/admin/coupons`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(e.error || "Failed to save coupon");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success(isEdit ? "Coupon updated" : "Coupon created");
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const togglePlan = (id: number) => {
    setForm(f => ({
      ...f,
      applicablePlanIds: f.applicablePlanIds.includes(id)
        ? f.applicablePlanIds.filter(p => p !== id)
        : [...f.applicablePlanIds, id],
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Tag className="w-4 h-4 text-primary" />
            {isEdit ? "Edit Coupon" : "Create Coupon"}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          {/* Code */}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs text-muted-foreground block mb-1.5">Coupon Code *</label>
              <input
                value={form.code}
                onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="WELCOME10"
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground uppercase font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs text-muted-foreground block mb-1.5">Status</label>
              <button
                onClick={() => setForm({ ...form, isActive: !form.isActive })}
                className={cn(
                  "w-full text-sm py-2 px-3 rounded border font-medium transition-colors",
                  form.isActive
                    ? "bg-green-500/10 text-green-400 border-green-500/30"
                    : "bg-muted/40 text-muted-foreground border-border"
                )}
              >
                {form.isActive ? "Active" : "Inactive"}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Description (optional)</label>
            <input
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Welcome discount for new users"
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Discount type + value */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Discount Type</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setForm({ ...form, discountType: "percent" })}
                  className={cn(
                    "flex-1 py-2 text-xs rounded border transition-colors flex items-center justify-center gap-1",
                    form.discountType === "percent"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-input hover:border-primary/50"
                  )}
                >
                  <Percent className="w-3 h-3" />Percent
                </button>
                <button
                  onClick={() => setForm({ ...form, discountType: "fixed" })}
                  className={cn(
                    "flex-1 py-2 text-xs rounded border transition-colors flex items-center justify-center gap-1",
                    form.discountType === "fixed"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-input hover:border-primary/50"
                  )}
                >
                  <IndianRupee className="w-3 h-3" />Fixed
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">
                Value {form.discountType === "percent" ? "(%)" : "(₹/$)"}
              </label>
              <input
                type="number"
                value={form.discountValue}
                onChange={e => setForm({ ...form, discountValue: e.target.value })}
                placeholder={form.discountType === "percent" ? "10" : "100"}
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Limits */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Total Uses Limit</label>
              <input
                type="number"
                value={form.maxUses}
                onChange={e => setForm({ ...form, maxUses: e.target.value })}
                placeholder="Unlimited"
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Per User Limit</label>
              <input
                type="number"
                value={form.perUserLimit}
                onChange={e => setForm({ ...form, perUserLimit: e.target.value })}
                placeholder="1"
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Min amount + expires */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Min Order Amount</label>
              <input
                type="number"
                value={form.minAmount}
                onChange={e => setForm({ ...form, minAmount: e.target.value })}
                placeholder="No minimum"
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">Expires On</label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={e => setForm({ ...form, expiresAt: e.target.value })}
                className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Applicable plans */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">
              Applicable Plans <span className="text-muted-foreground/60">(none = all plans)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {plans.filter(p => p.isActive).map(plan => (
                <button
                  key={plan.id}
                  onClick={() => togglePlan(plan.id)}
                  className={cn(
                    "text-xs px-3 py-1.5 rounded border transition-colors",
                    form.applicablePlanIds.includes(plan.id)
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-background border-input text-muted-foreground hover:border-primary/50"
                  )}
                >
                  {plan.name}
                </button>
              ))}
              {plans.length === 0 && (
                <p className="text-xs text-muted-foreground">No plans available</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Cancel</button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !form.code || !form.discountValue}
            className="text-xs px-4 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
          >
            {mutation.isPending ? "Saving..." : isEdit ? "Update Coupon" : "Create Coupon"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [modalCoupon, setModalCoupon] = useState<Coupon | null>(null);
  const [showModal, setShowModal] = useState(false);

  const { data: coupons = [], isLoading } = useQuery<Coupon[]>({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const res = await fetch("/api/admin/coupons", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load coupons");
      return res.json();
    },
  });

  const { data: plans = [] } = useQuery<ApiPlan[]>({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await fetch("/api/plans", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load plans");
      return res.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/coupons/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      toast.success("Coupon deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await fetch(`/api/admin/coupons/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error("Failed to update");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
  });

  const handleEdit = (c: Coupon) => {
    setModalCoupon(c);
    setShowModal(true);
  };
  const handleNew = () => {
    setModalCoupon(null);
    setShowModal(true);
  };
  const handleDelete = (c: Coupon) => {
    if (!confirm(`Delete coupon "${c.code}"? This cannot be undone.`)) return;
    deleteMutation.mutate(c.id);
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl">
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <Tag className="w-5 h-5 text-primary" />
              Coupon Codes
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Create discount codes for users to apply at checkout
            </p>
          </div>
          <button
            onClick={handleNew}
            className="text-xs px-4 py-2 rounded bg-primary hover:bg-primary/90 text-primary-foreground font-medium flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            New Coupon
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-card border border-border rounded animate-pulse" />
            ))}
          </div>
        ) : coupons.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-12 text-center">
            <Tag className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground mb-4">No coupon codes yet.</p>
            <button
              onClick={handleNew}
              className="text-xs px-4 py-2 rounded bg-primary hover:bg-primary/90 text-primary-foreground font-medium"
            >
              Create your first coupon
            </button>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 border-b border-border">
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">Discount</th>
                    <th className="px-4 py-3 font-medium">Usage</th>
                    <th className="px-4 py-3 font-medium">Limits</th>
                    <th className="px-4 py-3 font-medium">Expires</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {coupons.map(c => {
                    const expired = c.expiresAt && new Date(c.expiresAt).getTime() < Date.now();
                    const exhausted = c.maxUses != null && c.usedCount >= c.maxUses;
                    const planNames = c.applicablePlanIds && c.applicablePlanIds.length > 0
                      ? plans.filter(p => c.applicablePlanIds!.includes(p.id)).map(p => p.name).join(", ")
                      : "All plans";
                    return (
                      <tr key={c.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-mono font-semibold text-primary">{c.code}</p>
                            {c.description && (
                              <p className="text-xs text-muted-foreground mt-0.5">{c.description}</p>
                            )}
                            <p className="text-[10px] text-muted-foreground/70 mt-0.5">{planNames}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-foreground">
                            {c.discountType === "percent"
                              ? `${Number(c.discountValue)}%`
                              : `${Number(c.discountValue)}`}
                          </span>
                          <p className="text-[10px] text-muted-foreground">{c.discountType}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 text-foreground">
                            <Users className="w-3 h-3 text-muted-foreground" />
                            <span className="font-mono text-xs">
                              {c.usedCount}{c.maxUses != null ? ` / ${c.maxUses}` : ""}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          <p>Per user: <span className="text-foreground">{c.perUserLimit}</span></p>
                          {c.minAmount && <p>Min: {c.minAmount}</p>}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {fmtDate(c.expiresAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleActive.mutate({ id: c.id, isActive: !c.isActive })}
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-medium",
                              expired || exhausted
                                ? "bg-red-500/10 text-red-400 border-red-500/30"
                                : c.isActive
                                  ? "bg-green-500/10 text-green-400 border-green-500/30"
                                  : "bg-muted/40 text-muted-foreground border-border"
                            )}
                          >
                            {expired ? <><XCircle className="w-3 h-3" />Expired</>
                              : exhausted ? <><XCircle className="w-3 h-3" />Used Up</>
                              : c.isActive ? <><CheckCircle2 className="w-3 h-3" />Active</>
                              : "Inactive"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEdit(c)}
                              className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(c)}
                              className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <CouponModal
          editing={modalCoupon}
          plans={plans}
          onClose={() => { setShowModal(false); setModalCoupon(null); }}
        />
      )}
    </AdminLayout>
  );
}
