import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Clock, CheckCircle2, XCircle, FileText, Eye, Plus,
  IndianRupee, DollarSign, Receipt,
} from "lucide-react";

interface ApiPlan {
  id: number;
  name: string;
  slug: string;
  priceMonthly: number;
  priceInr: number;
  durationDays: number;
  isActive: boolean;
}

interface Payment {
  id: number;
  invoiceNumber: string;
  planName: string;
  amount: string;
  currency: string;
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
const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending:  <Clock className="w-3 h-3" />,
  approved: <CheckCircle2 className="w-3 h-3" />,
  rejected: <XCircle className="w-3 h-3" />,
};

const GATEWAYS = [
  { value: "bank_transfer", label: "Bank Transfer (NEFT/RTGS/IMPS)" },
  { value: "upi", label: "UPI" },
  { value: "cash", label: "Cash / In-Person" },
];

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function InvoiceModal({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const handlePrint = () => window.print();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-lg mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-6 space-y-4">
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
                    <p className="text-xs text-muted-foreground">{payment.subscriptionDays} days</p>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-foreground">
                    {payment.currency === "INR" ? "₹" : "$"}{Number(payment.amount).toLocaleString()}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted/20">
                  <td className="px-3 py-2 text-sm font-semibold text-foreground">Total</td>
                  <td className="px-3 py-2 text-right text-sm font-bold text-primary">
                    {payment.currency === "INR" ? "₹" : "$"}{Number(payment.amount).toLocaleString()}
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

          <div className="flex items-center gap-1.5">
            <span className={cn("text-xs px-2 py-0.5 rounded border flex items-center gap-1", STATUS_COLORS[payment.status])}>
              {STATUS_ICONS[payment.status]}
              {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
            </span>
            {payment.adminNote && (
              <span className="text-xs text-muted-foreground">— {payment.adminNote}</span>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 px-6 py-3 border-t border-border bg-muted/20">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Close</button>
          {payment.status === "approved" && (
            <button onClick={handlePrint} className="text-xs px-3 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground">Print / Save PDF</button>
          )}
        </div>
      </div>
    </div>
  );
}

function OfflinePaymentModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState<"inr" | "usd">("inr");
  const [selectedPlan, setSelectedPlan] = useState<ApiPlan | null>(null);
  const [gateway, setGateway] = useState("bank_transfer");
  const [transactionId, setTransactionId] = useState("");
  const [proofNotes, setProofNotes] = useState("");

  const { data: plans = [] } = useQuery<ApiPlan[]>({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await fetch("/api/plans", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load plans");
      return res.json() as Promise<ApiPlan[]>;
    },
  });

  const activePlans = plans.filter(p => p.isActive);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selectedPlan) throw new Error("No plan selected");
      const res = await fetch("/api/billing/offline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: selectedPlan.id,
          gateway,
          transactionId: transactionId.trim() || undefined,
          proofNotes: proofNotes.trim() || undefined,
          currency,
        }),
      });
      if (!res.ok) {
        const err = await res.json() as { error?: string };
        throw new Error(err.error || "Failed to submit");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Payment submitted — admin will review and approve shortly");
      queryClient.invalidateQueries({ queryKey: ["my-payments"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-card border border-border rounded-lg w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-border">
          <h3 className="font-semibold text-foreground">Submit Offline Payment</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Admin will verify and activate your subscription</p>
        </div>
        <div className="p-5 space-y-4">
          {/* Currency */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Currency</label>
            <div className="flex gap-2">
              {(["inr", "usd"] as const).map(c => (
                <button
                  key={c}
                  onClick={() => setCurrency(c)}
                  className={cn(
                    "flex-1 py-1.5 text-xs rounded border transition-colors flex items-center justify-center gap-1",
                    currency === c ? "bg-primary text-primary-foreground border-primary" : "bg-background text-foreground border-input hover:border-primary/50"
                  )}
                >
                  {c === "inr" ? <><IndianRupee className="w-3 h-3" />INR</> : <><DollarSign className="w-3 h-3" />USD</>}
                </button>
              ))}
            </div>
          </div>

          {/* Plan selection */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Select Plan</label>
            <div className="space-y-2">
              {activePlans.map(plan => (
                <button
                  key={plan.id}
                  onClick={() => setSelectedPlan(plan)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2.5 rounded border text-sm transition-colors",
                    selectedPlan?.id === plan.id
                      ? "bg-primary/10 border-primary text-foreground"
                      : "bg-background border-input text-foreground hover:border-primary/50"
                  )}
                >
                  <span className="font-medium">{plan.name}</span>
                  <span className="font-semibold text-primary">
                    {currency === "inr" ? `₹${plan.priceInr.toLocaleString()}` : `$${plan.priceMonthly}`}
                    <span className="text-xs text-muted-foreground font-normal ml-1">/ {plan.durationDays}d</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Payment Method</label>
            <select
              value={gateway}
              onChange={e => setGateway(e.target.value)}
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {GATEWAYS.map(g => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </div>

          {/* Transaction ID */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">
              Transaction / UTR Reference <span className="text-muted-foreground/60">(recommended)</span>
            </label>
            <input
              value={transactionId}
              onChange={e => setTransactionId(e.target.value)}
              placeholder="e.g. UTR123456789 or UPI ref"
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-muted-foreground block mb-1.5">Additional Notes <span className="text-muted-foreground/60">(optional)</span></label>
            <textarea
              value={proofNotes}
              onChange={e => setProofNotes(e.target.value)}
              placeholder="Any details to help admin verify your payment..."
              rows={2}
              className="w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded bg-muted hover:bg-muted/80 text-foreground">Cancel</button>
          <button
            onClick={() => mutation.mutate()}
            disabled={!selectedPlan || mutation.isPending}
            className="text-xs px-4 py-1.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
          >
            {mutation.isPending ? "Submitting..." : "Submit for Verification"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BillingPage() {
  const [viewInvoice, setViewInvoice] = useState<Payment | null>(null);
  const [showOfflineModal, setShowOfflineModal] = useState(false);

  const { data: payments = [], isLoading } = useQuery<Payment[]>({
    queryKey: ["my-payments"],
    queryFn: async () => {
      const res = await fetch("/api/billing/my-payments", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load payments");
      return res.json() as Promise<Payment[]>;
    },
  });

  return (
    <AppLayout>
      {viewInvoice && <InvoiceModal payment={viewInvoice} onClose={() => setViewInvoice(null)} />}
      {showOfflineModal && <OfflinePaymentModal onClose={() => setShowOfflineModal(false)} />}

      <div className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">Billing & Invoices</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Your payment history and invoices</p>
          </div>
          <button
            onClick={() => setShowOfflineModal(true)}
            className="flex items-center gap-1.5 text-sm px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Pay Offline
          </button>
        </div>

        {/* Info box */}
        <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-1.5">
          <p className="text-sm font-medium text-foreground">How offline payment works</p>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>1. Click <strong className="text-foreground">Pay Offline</strong> → select your plan and payment method</li>
            <li>2. Transfer the amount via bank/UPI/cash and enter the transaction reference</li>
            <li>3. Admin verifies and approves → your subscription activates instantly</li>
            <li>4. Download your invoice once approved</li>
          </ul>
        </div>

        {/* Payments list */}
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>
        ) : payments.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-10 text-center">
            <Receipt className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm font-medium text-foreground">No payments yet</p>
            <p className="text-xs text-muted-foreground mt-1">Submit an offline payment to get started</p>
            <button
              onClick={() => setShowOfflineModal(true)}
              className="mt-4 text-xs px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg"
            >
              Pay Offline
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {payments.map(p => (
              <div key={p.id} className="border border-border rounded-lg p-4 hover:bg-muted/10 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-primary">{p.invoiceNumber}</span>
                      <span className={cn("text-[10px] px-2 py-0.5 rounded border flex items-center gap-1", STATUS_COLORS[p.status])}>
                        {STATUS_ICONS[p.status]}{p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {p.planName} Plan
                      <span className="text-xs text-muted-foreground ml-1.5">· {p.subscriptionDays} days</span>
                    </p>
                    {p.transactionId && (
                      <p className="text-xs text-muted-foreground font-mono">Ref: {p.transactionId}</p>
                    )}
                    {p.status === "rejected" && p.adminNote && (
                      <p className="text-xs text-red-400">Rejected: {p.adminNote}</p>
                    )}
                    {p.status === "pending" && (
                      <p className="text-xs text-amber-400/80">Awaiting admin verification</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-foreground">
                      {p.currency === "INR" ? "₹" : "$"}{Number(p.amount).toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">{fmtDate(p.createdAt)}</p>
                    <button
                      onClick={() => setViewInvoice(p)}
                      className="mt-1.5 flex items-center gap-1 text-xs text-primary hover:text-primary/80 ml-auto"
                    >
                      <Eye className="w-3 h-3" />View Invoice
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
