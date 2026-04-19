import { useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  CheckCircle2, XCircle, Clock, FileText, ChevronDown, Eye,
  IndianRupee, DollarSign, Search, Filter,
} from "lucide-react";

interface BillingRow {
  id: number;
  invoiceNumber: string;
  userId: number;
  userName: string | null;
  userEmail: string | null;
  planName: string;
  amount: string;
  currency: string;
  paymentType: string;
  gateway: string | null;
  status: string;
  transactionId: string | null;
  proofNotes: string | null;
  adminNote: string | null;
  subscriptionDays: number;
  createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  pending:  "bg-amber-500/15 text-amber-400 border-amber-500/30",
  approved: "bg-green-500/15 text-green-400 border-green-500/30",
  rejected: "bg-red-500/15 text-red-400 border-red-500/30",
  cancelled:"bg-muted/40 text-muted-foreground border-border",
};

const GATEWAY_LABELS: Record<string, string> = {
  bank_transfer: "Bank Transfer",
  upi: "UPI",
  cash: "Cash",
  razorpay: "Razorpay",
  paypal: "PayPal",
  stripe: "Stripe",
};

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function fmtAmount(amount: string, currency: string) {
  return currency === "INR"
    ? `₹${Number(amount).toLocaleString("en-IN")}`
    : `$${Number(amount).toFixed(2)}`;
}

function InvoiceModal({ payment, onClose }: { payment: BillingRow; onClose: () => void }) {
  const handlePrint = () => window.print();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-lg mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
        <div id="invoice-print" className="p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground">ALPHARAPID</h2>
              <p className="text-xs text-muted-foreground">Automated Crypto Trading Platform</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Invoice</p>
              <p className="text-sm font-mono font-bold text-primary">{payment.invoiceNumber}</p>
              <p className="text-xs text-muted-foreground">{fmtDate(payment.createdAt)}</p>
            </div>
          </div>

          <div className="border-t border-border pt-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Billed To</p>
              <p className="text-sm font-medium text-foreground">{payment.userName || "—"}</p>
              <p className="text-xs text-muted-foreground">{payment.userEmail || "—"}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Status</p>
              <span className={cn("text-xs px-2 py-0.5 rounded border", STATUS_COLORS[payment.status])}>
                {payment.status.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="border border-border rounded overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40">
                  <th className="text-left px-3 py-2 text-xs text-muted-foreground font-medium">Description</th>
                  <th className="text-right px-3 py-2 text-xs text-muted-foreground font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border">
                  <td className="px-3 py-3">
                    <p className="font-medium text-foreground">{payment.planName} Plan</p>
                    <p className="text-xs text-muted-foreground">{payment.subscriptionDays} days · via {GATEWAY_LABELS[payment.gateway ?? ""] || payment.gateway || "Offline"}</p>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-foreground">
                    {fmtAmount(payment.amount, payment.currency)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted/20">
                  <td className="px-3 py-2 text-sm font-semibold text-foreground">Total</td>
                  <td className="px-3 py-2 text-right text-sm font-bold text-primary">
                    {fmtAmount(payment.amount, payment.currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {payment.transactionId && (
            <div className="bg-muted/20 rounded px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">Transaction / UTR Reference</p>
              <p className="text-sm font-mono text-foreground">{payment.transactionId}</p>
            </div>
          )}
          {payment.adminNote && (
            <div className="bg-muted/20 rounded px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">Note</p>
              <p className="text-xs text-foreground">{payment.adminNote}</p>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-6 py-3 border-t border-border bg-muted/20">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Close</button>
          <button onClick={handlePrint} className="text-xs px-3 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground">Print / Save PDF</button>
        </div>
      </div>
    </div>
  );
}

function RejectModal({ payment, onClose, onReject }: {
  payment: BillingRow;
  onClose: () => void;
  onReject: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-sm mx-4 p-5 space-y-4" onClick={e => e.stopPropagation()}>
        <h3 className="font-semibold text-foreground">Reject Payment</h3>
        <p className="text-xs text-muted-foreground">
          Rejecting <span className="text-foreground font-mono">{payment.invoiceNumber}</span> from{" "}
          <span className="text-foreground">{payment.userName}</span>.
        </p>
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Reason / Note (optional)</label>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="e.g. Invalid transaction ID, payment not received..."
            rows={3}
            className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Cancel</button>
          <button onClick={() => onReject(note)} className="text-xs px-3 py-1.5 rounded bg-red-500 hover:bg-red-600 text-white">Reject</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminBillingPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [viewInvoice, setViewInvoice] = useState<BillingRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BillingRow | null>(null);

  const { data: payments = [], isLoading } = useQuery<BillingRow[]>({
    queryKey: ["admin-billing"],
    queryFn: async () => {
      const res = await fetch("/api/admin/billing", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load billing");
      return res.json() as Promise<BillingRow[]>;
    },
    refetchInterval: 30_000,
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, adminNote }: { id: number; adminNote?: string }) => {
      const res = await fetch(`/api/admin/billing/${id}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ adminNote }),
      });
      if (!res.ok) throw new Error("Failed to approve");
    },
    onSuccess: () => {
      toast.success("Payment approved — subscription activated");
      queryClient.invalidateQueries({ queryKey: ["admin-billing"] });
    },
    onError: () => toast.error("Failed to approve payment"),
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, adminNote }: { id: number; adminNote: string }) => {
      const res = await fetch(`/api/admin/billing/${id}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ adminNote }),
      });
      if (!res.ok) throw new Error("Failed to reject");
    },
    onSuccess: () => {
      toast.success("Payment rejected");
      setRejectTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-billing"] });
    },
    onError: () => toast.error("Failed to reject payment"),
  });

  const pendingCount = payments.filter(p => p.status === "pending").length;

  const filtered = payments.filter(p => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        (p.userName?.toLowerCase().includes(q) ?? false) ||
        (p.userEmail?.toLowerCase().includes(q) ?? false) ||
        p.planName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AdminLayout>
      {viewInvoice && <InvoiceModal payment={viewInvoice} onClose={() => setViewInvoice(null)} />}
      {rejectTarget && (
        <RejectModal
          payment={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onReject={(note) => rejectMutation.mutate({ id: rejectTarget.id, adminNote: note })}
        />
      )}

      <div className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">Billing & Invoices</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage payments and approve offline transactions</p>
          </div>
          {pendingCount > 0 && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium">
              {pendingCount} pending
            </span>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search user, invoice, plan..."
              className="pl-8 pr-3 py-1.5 text-sm bg-background border border-input rounded text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary w-56"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-muted/30 rounded-lg p-1">
            {["all", "pending", "approved", "rejected"].map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "text-xs px-3 py-1 rounded-md capitalize transition-colors",
                  statusFilter === s
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s}
                {s === "pending" && pendingCount > 0 && (
                  <span className="ml-1 text-amber-400">({pendingCount})</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="border border-border rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No payments found</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Invoice</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">User</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Plan</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Amount</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Method</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Status</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Date</th>
                  <th className="text-right px-4 py-3 text-xs text-muted-foreground font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => (
                  <tr key={p.id} className={cn("border-b border-border last:border-0", i % 2 === 0 ? "" : "bg-muted/10")}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-primary">{p.invoiceNumber}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground text-xs">{p.userName || "—"}</p>
                      <p className="text-muted-foreground text-[11px]">{p.userEmail || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground text-xs">{p.planName}</p>
                      <p className="text-muted-foreground text-[11px]">{p.subscriptionDays}d</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-foreground font-semibold text-xs flex items-center gap-0.5">
                        {p.currency === "INR" ? <IndianRupee className="w-3 h-3" /> : <DollarSign className="w-3 h-3" />}
                        {Number(p.amount).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground text-xs capitalize">{GATEWAY_LABELS[p.gateway ?? ""] || p.gateway || "—"}</p>
                      {p.transactionId && (
                        <p className="text-[11px] text-muted-foreground font-mono truncate max-w-[100px]">{p.transactionId}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("text-[10px] px-2 py-0.5 rounded border capitalize", STATUS_COLORS[p.status])}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(p.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setViewInvoice(p)}
                          className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                          title="View Invoice"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {p.status === "pending" && (
                          <>
                            <button
                              onClick={() => approveMutation.mutate({ id: p.id })}
                              disabled={approveMutation.isPending}
                              className="p-1 text-green-400 hover:text-green-300 transition-colors"
                              title="Approve"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setRejectTarget(p)}
                              className="p-1 text-red-400 hover:text-red-300 transition-colors"
                              title="Reject"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {p.proofNotes && (
                          <div className="relative group">
                            <FileText className="w-3.5 h-3.5 text-muted-foreground cursor-pointer" />
                            <div className="absolute right-0 bottom-6 z-10 hidden group-hover:block w-48 bg-popover border border-border rounded p-2 text-xs text-foreground shadow-lg">
                              {p.proofNotes}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
