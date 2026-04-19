import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Clock, CheckCircle2, XCircle, FileText, Eye, Plus, Receipt,
} from "lucide-react";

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


export default function BillingPage() {
  const [viewInvoice, setViewInvoice] = useState<Payment | null>(null);
  const [, navigate] = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");
    const invoice = params.get("invoice");
    if (status === "success") {
      toast.success(invoice ? `Payment received for ${invoice}. Subscription activating...` : "Payment received!");
      navigate("/billing", { replace: true });
    } else if (status === "cancel") {
      toast.error("Payment was cancelled");
      navigate("/billing", { replace: true });
    } else if (status === "pending") {
      toast.info("Payment is pending confirmation from gateway");
      navigate("/billing", { replace: true });
    }
  }, [navigate]);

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

      <div className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">Billing & Invoices</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Your payment history and invoices</p>
          </div>
          <Link href="/subscription">
            <button className="flex items-center gap-1.5 text-sm px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors">
              <Plus className="w-4 h-4" />
              Subscribe to a Plan
            </button>
          </Link>
        </div>

        {/* Info box */}
        <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-1.5">
          <p className="text-sm font-medium text-foreground">How payments work</p>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>1. Go to <strong className="text-foreground">Plans &amp; Strategies</strong> and pick a plan</li>
            <li>2. Choose a payment method (NOWPayments, Stripe, Razorpay, etc.) and complete the transfer</li>
            <li>3. Enter the transaction reference — admin verifies and activates your subscription</li>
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
            <p className="text-xs text-muted-foreground mt-1">Subscribe to a plan to get started</p>
            <Link href="/subscription">
              <button className="mt-4 text-xs px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg">
                Subscribe to a Plan
              </button>
            </Link>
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
