import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type PaymentGateway } from "@/lib/admin-fetch";
import {
  Wallet, Eye, EyeOff, Save, CheckCircle2, XCircle, ChevronDown, ChevronUp, Loader2, Copy
} from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  india: "India — Fiat Gateways",
  international: "International — Fiat Gateways",
  crypto: "Crypto Payment Gateways",
};

type FieldSpec = { label: string; optional?: boolean; auto?: boolean; helper?: string };
type GatewayFields = { apiKey: FieldSpec; apiSecret: FieldSpec; webhookSecret: FieldSpec };

const FIELD_LABELS: Record<string, GatewayFields> = {
  razorpay: {
    apiKey: { label: "Key ID" },
    apiSecret: { label: "Key Secret" },
    webhookSecret: { label: "Webhook Secret", optional: true },
  },
  payu: {
    apiKey: { label: "Merchant Key" },
    apiSecret: { label: "Merchant Salt" },
    webhookSecret: { label: "Webhook Salt", optional: true },
  },
  cashfree: {
    apiKey: { label: "App ID" },
    apiSecret: { label: "Secret Key" },
    webhookSecret: { label: "Webhook Secret", optional: true },
  },
  instamojo: {
    apiKey: { label: "API Key" },
    apiSecret: { label: "Auth Token" },
    webhookSecret: { label: "Private Salt", optional: true },
  },
  ccavenue: {
    apiKey: { label: "Merchant ID" },
    apiSecret: { label: "Working Key" },
    webhookSecret: { label: "Access Code" },
  },
  paypal: {
    apiKey: { label: "Client ID" },
    apiSecret: { label: "Client Secret" },
    webhookSecret: { label: "Webhook ID", optional: true },
  },
  stripe: {
    apiKey: { label: "Publishable Key" },
    apiSecret: { label: "Secret Key" },
    webhookSecret: { label: "Webhook Signing Secret", optional: true, helper: "Get from Stripe Dashboard → Webhooks after adding the URL below." },
  },
  nowpayments: {
    apiKey: { label: "API Key", helper: "Found in NOWPayments Dashboard → Store Settings → API Keys." },
    apiSecret: { label: "IPN Secret", optional: true, helper: "Optional — only needed if you enable IPN signature verification." },
    webhookSecret: { label: "IPN Callback URL", auto: true, helper: "Paste this into NOWPayments → Store Settings → IPN Callback URL." },
  },
  coinpayments: {
    apiKey: { label: "Public Key" },
    apiSecret: { label: "Private Key" },
    webhookSecret: { label: "IPN Secret", optional: true },
  },
  coingate: {
    apiKey: { label: "API Token" },
    apiSecret: { label: "—", optional: true },
    webhookSecret: { label: "—", optional: true },
  },
  binancepay: {
    apiKey: { label: "API Key" },
    apiSecret: { label: "API Secret" },
    webhookSecret: { label: "Webhook URL", auto: true, helper: "Add this URL in your Binance Pay merchant dashboard." },
  },
  coinbase_commerce: {
    apiKey: { label: "API Key" },
    apiSecret: { label: "—", optional: true },
    webhookSecret: { label: "Webhook Shared Secret", optional: true },
  },
};

function getCallbackUrl(gatewayName: string): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/api/webhooks/${gatewayName}`;
}

interface GatewayCardProps {
  gw: PaymentGateway;
  onUpdate: (updated: PaymentGateway) => void;
}

function MaskedInput({ value, onChange, placeholder, label }: {
  value: string; onChange: (v: string) => void; placeholder?: string; label: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="block text-xs text-muted-foreground mb-1">{label}</label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder ?? "••••••••"}
          className="w-full px-3 py-1.5 pr-8 bg-background border border-input rounded text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          {show ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
        </button>
      </div>
    </div>
  );
}

function FieldRenderer({ spec, value, onChange, gatewayName }: {
  spec: FieldSpec;
  value: string;
  onChange: (v: string) => void;
  gatewayName: string;
}) {
  const [copied, setCopied] = useState(false);

  if (spec.auto) {
    const url = getCallbackUrl(gatewayName);
    return (
      <div>
        <label className="block text-xs text-muted-foreground mb-1 flex items-center gap-1">
          {spec.label}
          <span className="text-[10px] text-primary/70 font-normal">(auto-generated)</span>
        </label>
        <div className="relative">
          <input
            readOnly
            value={url}
            className="w-full px-3 py-1.5 pr-9 bg-muted/40 border border-input rounded text-xs text-foreground font-mono select-all focus:outline-none"
            onFocus={e => e.currentTarget.select()}
          />
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {}
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
            title="Copy"
          >
            {copied ? <CheckCircle2 className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
        {spec.helper && (
          <p className="text-[10px] text-muted-foreground/70 mt-1">{spec.helper}</p>
        )}
      </div>
    );
  }

  return (
    <div>
      <label className="block text-xs text-muted-foreground mb-1 flex items-center gap-1">
        {spec.label}
        {spec.optional && <span className="text-[10px] text-muted-foreground/60 font-normal">(optional)</span>}
      </label>
      <MaskedInput label="" value={value} onChange={onChange} />
      {spec.helper && (
        <p className="text-[10px] text-muted-foreground/70 mt-1">{spec.helper}</p>
      )}
    </div>
  );
}

function parseMode(extraConfig: string | null | undefined): "sandbox" | "live" {
  try {
    const parsed = extraConfig ? JSON.parse(extraConfig) : {};
    return parsed.mode === "live" ? "live" : "sandbox";
  } catch {
    return "sandbox";
  }
}

function GatewayCard({ gw, onUpdate }: GatewayCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [enabled, setEnabled] = useState(gw.enabled);
  const [apiKey, setApiKey] = useState(gw.apiKey ?? "");
  const [apiSecret, setApiSecret] = useState(gw.apiSecret ?? "");
  const [webhookSecret, setWebhookSecret] = useState(gw.webhookSecret ?? "");
  const [mode, setMode] = useState<"sandbox" | "live">(parseMode((gw as { extraConfig?: string | null }).extraConfig));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const supportsMode = gw.name === "paypal" || gw.name === "razorpay" || gw.name === "stripe";

  const labels: GatewayFields = FIELD_LABELS[gw.name] ?? {
    apiKey: { label: "API Key" },
    apiSecret: { label: "API Secret", optional: true },
    webhookSecret: { label: "Webhook Secret", optional: true },
  };

  const isFieldVisible = (spec: FieldSpec) => spec.label !== "—" && spec.label !== "–";

  const handleToggle = async () => {
    const next = !enabled;
    setEnabled(next);
    try {
      const updated = await adminApi.updatePaymentGateway(gw.name, { enabled: next });
      onUpdate(updated);
    } catch {
      setEnabled(!next);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await adminApi.updatePaymentGateway(gw.name, {
        apiKey: apiKey || undefined,
        apiSecret: apiSecret || undefined,
        webhookSecret: webhookSecret || undefined,
        extraConfig: supportsMode ? JSON.stringify({ mode }) : undefined,
      });
      onUpdate(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      // keep form open
    } finally {
      setSaving(false);
    }
  };

  const hasKeys = !!(gw.apiKey || gw.apiSecret || gw.webhookSecret);

  return (
    <div className={cn(
      "border rounded-lg overflow-hidden transition-colors",
      enabled ? "border-primary/30 bg-primary/5" : "border-border bg-card"
    )}>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className={cn(
          "w-2 h-2 rounded-full shrink-0",
          enabled ? "bg-green-400" : "bg-muted-foreground/30"
        )} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">{gw.displayName}</p>
          {gw.name === "offline_payment" ? (
            <p className="text-xs text-muted-foreground">
              {enabled ? "Active — users can submit offline payments" : "Disabled — users cannot submit offline payments"}
            </p>
          ) : hasKeys ? (
            <p className="text-xs text-muted-foreground">
              {enabled ? "Active" : "Configured"} · Keys saved
            </p>
          ) : (
            <p className="text-xs text-muted-foreground/50">No keys configured</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleToggle}
            className={cn(
              "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
              enabled ? "bg-primary" : "bg-muted"
            )}
          >
            <span className={cn(
              "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform",
              enabled ? "translate-x-4.5" : "translate-x-0.5"
            )} />
          </button>
          <button
            onClick={() => setExpanded(e => !e)}
            className="p-1 text-muted-foreground hover:text-foreground transition-colors"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        gw.name === "offline_payment" ? (
          <div className="px-4 pb-4 border-t border-border/50 pt-3 space-y-2">
            <p className="text-xs text-muted-foreground">
              When enabled, users can submit payments via <strong className="text-foreground">Bank Transfer, UPI, or Cash</strong>.
              They enter their transaction reference and you approve or reject from the <strong className="text-foreground">Admin → Billing</strong> page.
              No API keys required.
            </p>
            <p className="text-xs text-muted-foreground">
              Toggle the switch above to enable or disable this option for users.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="px-4 pb-4 border-t border-border/50 pt-3 space-y-3">
            {supportsMode && (
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode("sandbox")}
                    className={cn(
                      "px-3 py-1.5 text-xs rounded border transition-colors",
                      mode === "sandbox"
                        ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
                        : "border-input bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Sandbox / Test
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("live")}
                    className={cn(
                      "px-3 py-1.5 text-xs rounded border transition-colors",
                      mode === "live"
                        ? "border-green-400/60 bg-green-400/10 text-green-300"
                        : "border-input bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Live / Production
                  </button>
                </div>
                <p className="text-[10px] text-muted-foreground/70 mt-1">
                  {mode === "sandbox"
                    ? "Using TEST credentials — no real money is charged."
                    : "Using LIVE credentials — real customer payments will be processed."}
                  {" "}Make sure the Client ID & Secret below are from the matching mode in your {gw.displayName} developer dashboard.
                </p>
              </div>
            )}
            {isFieldVisible(labels.apiKey) && (
              <FieldRenderer spec={labels.apiKey} value={apiKey} onChange={setApiKey} gatewayName={gw.name} />
            )}
            {isFieldVisible(labels.apiSecret) && (
              <FieldRenderer spec={labels.apiSecret} value={apiSecret} onChange={setApiSecret} gatewayName={gw.name} />
            )}
            {isFieldVisible(labels.webhookSecret) && (
              <FieldRenderer spec={labels.webhookSecret} value={webhookSecret} onChange={setWebhookSecret} gatewayName={gw.name} />
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : saved ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <Save className="w-3 h-3" />
                )}
                {saving ? "Saving…" : saved ? "Saved!" : "Save keys"}
              </button>
              {hasKeys && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm("Clear all keys for this gateway?")) return;
                    await adminApi.updatePaymentGateway(gw.name, { apiKey: "", apiSecret: "", webhookSecret: "" });
                    setApiKey(""); setApiSecret(""); setWebhookSecret("");
                    onUpdate({ ...gw, apiKey: null, apiSecret: null, webhookSecret: null });
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-destructive/30 text-destructive text-xs rounded hover:bg-destructive/10 transition-colors"
                >
                  <XCircle className="w-3 h-3" />
                  Clear keys
                </button>
              )}
            </div>
          </form>
        )
      )}
    </div>
  );
}

export default function AdminPaymentsPage() {
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi.getPaymentGateways()
      .then(setGateways)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleUpdate = (updated: PaymentGateway) => {
    setGateways(prev => prev.map(g => g.name === updated.name ? updated : g));
  };

  const categories = ["india", "international", "crypto"];
  const byCategory = (cat: string) => gateways.filter(g => g.category === cat);
  const enabledCount = gateways.filter(g => g.enabled).length;

  return (
    <AdminLayout>
      <div className="p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Payment Gateways</h1>
            <p className="text-sm text-muted-foreground">
              {enabledCount > 0
                ? `${enabledCount} gateway${enabledCount > 1 ? "s" : ""} active`
                : "No gateways enabled — toggle to activate"}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2.5 bg-destructive/10 border border-destructive/20 rounded text-sm text-destructive">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-8">
            {categories.map(cat => {
              const items = byCategory(cat);
              if (items.length === 0) return null;
              return (
                <section key={cat}>
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {CATEGORY_LABELS[cat] ?? cat}
                  </h2>
                  <div className="space-y-2">
                    {items.map(gw => (
                      <GatewayCard key={gw.name} gw={gw} onUpdate={handleUpdate} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <div className="mt-8 p-4 bg-muted/30 rounded-lg border border-border">
          <p className="text-xs font-medium text-foreground mb-1">How gateway activation works</p>
          <p className="text-xs text-muted-foreground">
            Toggling a gateway on/off controls its visibility on the subscription page for users.
            Keys are stored encrypted in the database and used server-side for payment processing.
            Changes take effect immediately.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}
