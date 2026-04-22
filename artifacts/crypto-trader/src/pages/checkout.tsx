import { useEffect, useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getGetSubscriptionQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import {
  CreditCard, IndianRupee, DollarSign, Tag, Check, Loader2,
  ChevronLeft, Shield, Globe2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface EnabledGateway {
  name: string;
  displayName: string;
  category: string;
}

interface ApiPlan {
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
}

interface MeResponse {
  id: number;
  name: string;
  email: string;
  billingName: string | null;
  billingAddress: string | null;
  billingCity: string | null;
  userState: string | null;
  billingPostalCode: string | null;
  userCountry: string | null;
}

// Minimal ISO-3166 alpha-2 list, India first then common others. The full
// list is intentionally short — most countries can be picked, but we don't
// want a 250-item dropdown. Users can type a custom 2-letter code if needed.
const COUNTRY_OPTIONS: Array<{ code: string; name: string }> = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SG", name: "Singapore" },
  { code: "AU", name: "Australia" },
  { code: "CA", name: "Canada" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "NL", name: "Netherlands" },
  { code: "JP", name: "Japan" },
  { code: "HK", name: "Hong Kong" },
  { code: "MY", name: "Malaysia" },
  { code: "ID", name: "Indonesia" },
  { code: "PH", name: "Philippines" },
  { code: "TH", name: "Thailand" },
  { code: "OTHER", name: "Other (enter code)" },
];

export default function CheckoutPage() {
  const [location, navigate] = useLocation();
  const queryClient = useQueryClient();

  // Read planId from query string. Wouter doesn't parse query params, so
  // we use the browser API directly.
  const planId = useMemo(() => {
    if (typeof window === "undefined") return null;
    const sp = new URLSearchParams(window.location.search);
    const raw = sp.get("planId");
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [location]);

  // ── Data ──────────────────────────────────────────────────────────────
  const { data: me, isLoading: meLoading } = useQuery<MeResponse>({
    queryKey: ["me-billing"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (!res.ok) throw new Error("Not signed in");
      return res.json();
    },
    staleTime: 30_000,
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery<ApiPlan[]>({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await fetch("/api/plans", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load plans");
      return res.json() as Promise<ApiPlan[]>;
    },
    staleTime: 60_000,
  });

  const plan = plans.find(p => p.id === planId) || null;

  const { data: branding } = useQuery<{ gstEnabled: boolean; gstRate: string }>({
    queryKey: ["public-branding-tax"],
    queryFn: async () => {
      const res = await fetch("/api/public/branding");
      if (!res.ok) throw new Error("Failed to load branding");
      return res.json();
    },
    staleTime: 60_000,
  });
  const gstEnabled = !!branding?.gstEnabled;

  const { data: enabledGateways = [], isLoading: gwLoading } = useQuery<EnabledGateway[]>({
    queryKey: ["enabled-gateways"],
    queryFn: async () => {
      const res = await fetch("/api/payment-gateways/enabled", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load payment options");
      return res.json() as Promise<EnabledGateway[]>;
    },
    staleTime: 60_000,
  });

  // ── Form state ────────────────────────────────────────────────────────
  // Defaults driven by user's saved billing details (so returning customers
  // see their own info pre-filled). Country defaults to "IN" until we know
  // otherwise — this matches the schema default.
  const [country, setCountry] = useState("IN");
  const [customCountry, setCustomCountry] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [billState, setBillState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Currency: India → INR by default, else USD.
  const [currency, setCurrency] = useState<"inr" | "usd">("inr");
  const [gateway, setGateway] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [proofNotes, setProofNotes] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    finalAmount: number;
    description: string | null;
  } | null>(null);

  // Hydrate from /me once it loads. We only set fields that aren't already
  // dirty (i.e. only on first load) to avoid clobbering user edits if the
  // me query refetches.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (hydrated || !me) return;
    setName(me.billingName || me.name || "");
    setAddress(me.billingAddress || "");
    setCity(me.billingCity || "");
    setBillState(me.userState || "");
    setPostalCode(me.billingPostalCode || "");
    const c = (me.userCountry || "IN").toUpperCase();
    if (COUNTRY_OPTIONS.some(o => o.code === c)) {
      setCountry(c);
    } else {
      setCountry("OTHER");
      setCustomCountry(c);
    }
    setCurrency(c === "IN" ? "inr" : "usd");
    setHydrated(true);
  }, [me, hydrated]);

  // Currency-aware gateway gating (mirrors subscription.tsx behaviour).
  const onlineGateways = enabledGateways.filter(g =>
    currency === "inr"
      ? g.category === "india"
      : g.category === "crypto" || g.category === "online",
  );
  const selectedGateway = onlineGateways.find(g => g.name === gateway);

  useEffect(() => {
    if (onlineGateways.length === 0) return;
    if (!gateway || !onlineGateways.some(g => g.name === gateway)) {
      setGateway(onlineGateways[0].name);
    }
  }, [onlineGateways, gateway]);

  // ── Pricing ───────────────────────────────────────────────────────────
  const baseAmount = plan
    ? currency === "inr" && plan.priceInr > 0 ? plan.priceInr : plan.priceMonthly
    : 0;
  const symbol = currency === "inr" && plan && plan.priceInr > 0 ? "₹" : "$";
  const fmt = (n: number) =>
    `${symbol}${n.toLocaleString(currency === "inr" ? "en-IN" : "en-US")}`;
  const finalAmount = appliedCoupon ? appliedCoupon.finalAmount : baseAmount;

  // Resolve effective country code that we'll send to the API.
  const effectiveCountry = (country === "OTHER" ? customCountry : country)
    .trim().toUpperCase().slice(0, 2);
  const isExport = !!effectiveCountry && effectiveCountry !== "IN";

  // ── Mutations ─────────────────────────────────────────────────────────
  const validateCoupon = useMutation({
    mutationFn: async () => {
      if (!plan) throw new Error("Plan not loaded");
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code: couponInput.trim(), planId: plan.id, currency }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error((json as { error?: string }).error || "Invalid coupon");
      return json as { code: string; discountAmount: number; finalAmount: number; description: string | null };
    },
    onSuccess: (data) => { setAppliedCoupon(data); toast.success(`Coupon ${data.code} applied`); },
    onError: (e: Error) => { setAppliedCoupon(null); toast.error(e.message); },
  });

  const handleCurrencyChange = (c: "inr" | "usd") => {
    setCurrency(c);
    if (appliedCoupon) {
      setAppliedCoupon(null);
      setCouponInput("");
      toast.info("Re-apply coupon for new currency");
    }
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (!plan) throw new Error("Plan not loaded");
      // Required-field guard. We don't enforce postal code globally because
      // formats vary too widely; the server will accept whatever we send.
      if (!name.trim()) throw new Error("Please enter your full name");
      if (!effectiveCountry || !/^[A-Z]{2}$/.test(effectiveCountry)) {
        throw new Error("Please select a valid country");
      }
      if (!address.trim()) throw new Error("Please enter your billing address");
      if (!city.trim()) throw new Error("Please enter your city");
      if (effectiveCountry === "IN" && !billState.trim()) {
        throw new Error("Please enter your state (required for GST)");
      }
      if (!gateway) throw new Error("Please select a payment method");

      const billing = {
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        state: billState.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        country: effectiveCountry,
      };

      // Try real online checkout first.
      const checkoutRes = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: plan.id,
          gateway,
          currency,
          couponCode: appliedCoupon?.code,
          billing,
        }),
      });

      if (checkoutRes.ok) {
        const data = await checkoutRes.json() as { redirectUrl?: string; invoiceNumber?: string };
        if (data.redirectUrl) return { kind: "redirect" as const, url: data.redirectUrl };
      }
      const checkoutErr = await checkoutRes.json().catch(() => ({})) as { error?: string };
      const isUnsupported = checkoutRes.status === 400 && /not yet wired up|missing API credentials/i.test(checkoutErr.error ?? "");
      if (!isUnsupported) throw new Error(checkoutErr.error || "Failed to start payment");

      // Fall back to manual reference flow.
      const res = await fetch("/api/billing/offline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: plan.id,
          gateway,
          transactionId: transactionId.trim() || undefined,
          proofNotes: proofNotes.trim() || undefined,
          currency,
          couponCode: appliedCoupon?.code,
          billing,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(err.error || "Failed to submit payment");
      }
      return { kind: "manual" as const };
    },
    onSuccess: (result) => {
      if (result.kind === "redirect") {
        toast.info("Redirecting to payment gateway...");
        window.location.href = result.url;
        return;
      }
      toast.success("Payment submitted — admin will verify and activate your plan shortly");
      queryClient.invalidateQueries({ queryKey: ["my-payments"] });
      queryClient.invalidateQueries({ queryKey: getGetSubscriptionQueryKey() });
      navigate("/subscription");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Render guards ─────────────────────────────────────────────────────
  if (planId == null) {
    return (
      <AppLayout>
        <div className="p-6 max-w-2xl">
          <h1 className="text-xl font-semibold text-foreground mb-2">Choose a plan first</h1>
          <p className="text-sm text-muted-foreground mb-4">
            We need to know which plan you want to subscribe to.
          </p>
          <Link href="/subscription" className="text-sm text-primary hover:underline">
            ← Back to plans
          </Link>
        </div>
      </AppLayout>
    );
  }

  if (plansLoading || meLoading) {
    return (
      <AppLayout>
        <div className="p-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading checkout…
        </div>
      </AppLayout>
    );
  }

  if (!plan) {
    return (
      <AppLayout>
        <div className="p-6 max-w-2xl">
          <h1 className="text-xl font-semibold text-foreground mb-2">Plan not found</h1>
          <p className="text-sm text-muted-foreground mb-4">
            The plan you're trying to subscribe to doesn't exist or has been deactivated.
          </p>
          <Link href="/subscription" className="text-sm text-primary hover:underline">
            ← Back to plans
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Link href="/subscription" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-2">
            <ChevronLeft className="w-3 h-3" /> Back to plans
          </Link>
          <h1 className="text-2xl font-semibold text-foreground">Checkout</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review your order, fill in your billing details, and choose how you'd like to pay.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr,360px] gap-6">
          {/* LEFT: forms */}
          <div className="space-y-5">
            {/* Billing details */}
            <section className="bg-card border border-border rounded-lg p-5">
              <h2 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-primary" />
                Billing details
              </h2>
              <p className="text-xs text-muted-foreground mb-4">
                These details appear on your tax invoice. Customers outside India are zero-rated under GST §16 (export of services).
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Full name" required>
                  <input value={name} onChange={e => setName(e.target.value)}
                    className={inputCls} placeholder="As it should appear on invoice" />
                </Field>
                <Field label="Country" required>
                  <select value={country} onChange={e => setCountry(e.target.value)} className={inputCls}>
                    {COUNTRY_OPTIONS.map(o => (
                      <option key={o.code} value={o.code}>{o.name}</option>
                    ))}
                  </select>
                </Field>
                {country === "OTHER" && (
                  <Field label="Country code (ISO 2-letter)" required>
                    <input
                      value={customCountry}
                      onChange={e => setCustomCountry(e.target.value.toUpperCase().slice(0, 2))}
                      maxLength={2}
                      placeholder="e.g. NZ"
                      className={cn(inputCls, "font-mono uppercase")}
                    />
                  </Field>
                )}
                <Field label="Address" required className="md:col-span-2">
                  <input value={address} onChange={e => setAddress(e.target.value)}
                    className={inputCls} placeholder="Street, building, apartment" />
                </Field>
                <Field label="City" required>
                  <input value={city} onChange={e => setCity(e.target.value)} className={inputCls} />
                </Field>
                <Field label={effectiveCountry === "IN" ? "State (required for GST)" : "State / Region"} required={effectiveCountry === "IN"}>
                  <input value={billState} onChange={e => setBillState(e.target.value)} className={inputCls}
                    placeholder={effectiveCountry === "IN" ? "e.g. Maharashtra" : "Optional"} />
                </Field>
                <Field label="Postal code">
                  <input value={postalCode} onChange={e => setPostalCode(e.target.value)} className={inputCls} />
                </Field>
                <Field label="Email">
                  <input value={me?.email ?? ""} disabled className={cn(inputCls, "opacity-60 cursor-not-allowed")} />
                </Field>
              </div>
            </section>

            {/* Payment */}
            <section className="bg-card border border-border rounded-lg p-5">
              <h2 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                Payment method
              </h2>
              <p className="text-xs text-muted-foreground mb-4">
                Pick your currency and a supported gateway.
              </p>

              {/* Currency */}
              <div className="mb-4">
                <label className="text-xs text-muted-foreground block mb-1.5">Pay in</label>
                <div className="flex gap-2">
                  {(["inr", "usd"] as const).map(c => (
                    <button
                      key={c}
                      onClick={() => handleCurrencyChange(c)}
                      type="button"
                      className={cn(
                        "flex-1 py-2 text-xs rounded border transition-colors flex items-center justify-center gap-1",
                        currency === c
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-input hover:border-primary/50",
                      )}
                    >
                      {c === "inr" ? <><IndianRupee className="w-3 h-3" />INR</> : <><DollarSign className="w-3 h-3" />USD</>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gateways */}
              <div className="mb-4">
                <label className="text-xs text-muted-foreground block mb-1.5">Gateway</label>
                {gwLoading ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                    <Loader2 className="w-3 h-3 animate-spin" /> Loading payment options…
                  </div>
                ) : onlineGateways.length === 0 ? (
                  <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded p-2.5">
                    No {currency.toUpperCase()} payment methods are currently enabled.{" "}
                    <Link href="/contact" className="underline">Contact support</Link>.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {onlineGateways.map(g => (
                      <button
                        key={g.name}
                        type="button"
                        onClick={() => setGateway(g.name)}
                        className={cn(
                          "w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded border transition-colors",
                          gateway === g.name
                            ? "border-primary bg-primary/10"
                            : "border-input bg-background hover:border-primary/40",
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={cn(
                            "w-3 h-3 rounded-full border-2 shrink-0",
                            gateway === g.name ? "border-primary bg-primary" : "border-muted-foreground/40",
                          )} />
                          <span className="text-sm font-medium text-foreground truncate">{g.displayName}</span>
                          <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 shrink-0">
                            {g.category === "crypto" ? "Crypto" : g.category === "india" ? "India" : "Online"}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual reference (only when selected gateway is non-instant) */}
              {selectedGateway && (
                <div className="space-y-3 pt-3 border-t border-border">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    If <strong className="text-foreground">{selectedGateway.displayName}</strong> doesn't redirect you to a hosted checkout
                    (e.g. crypto or bank transfer), enter the transaction reference below — admin will verify and activate your plan.
                  </p>
                  <Field label="Transaction hash / reference">
                    <input value={transactionId} onChange={e => setTransactionId(e.target.value)}
                      className={inputCls} placeholder="Tx hash, payment ID, or reference" />
                  </Field>
                  <Field label="Notes (optional)">
                    <textarea value={proofNotes} onChange={e => setProofNotes(e.target.value)}
                      rows={2}
                      className={cn(inputCls, "resize-none")}
                      placeholder="Any details to help admin verify your payment…" />
                  </Field>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT: order summary */}
          <aside className="space-y-4 lg:sticky lg:top-6 self-start">
            <div className="bg-card border border-border rounded-lg p-5">
              <h2 className="text-sm font-semibold text-foreground mb-3">Order summary</h2>

              <div className="space-y-2 pb-3 border-b border-border">
                <p className="text-base font-semibold text-foreground">{plan.name}</p>
                {plan.description && (
                  <p className="text-xs text-muted-foreground">{plan.description}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Access for <strong className="text-foreground">{plan.durationDays} days</strong>
                </p>
              </div>

              {/* Coupon */}
              <div className="py-3 border-b border-border">
                <label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1">
                  <Tag className="w-3 h-3" /> Coupon code
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-green-500/10 border border-green-500/30 rounded px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Check className="w-3.5 h-3.5 text-green-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-mono font-semibold text-green-400">{appliedCoupon.code}</p>
                        {appliedCoupon.description && (
                          <p className="text-[10px] text-muted-foreground truncate">{appliedCoupon.description}</p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setAppliedCoupon(null); setCouponInput(""); }}
                      className="text-xs text-muted-foreground hover:text-destructive shrink-0 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={e => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter code"
                      className={cn(inputCls, "uppercase font-mono")}
                    />
                    <button
                      type="button"
                      onClick={() => validateCoupon.mutate()}
                      disabled={!couponInput.trim() || validateCoupon.isPending}
                      className="text-xs px-3 rounded bg-muted hover:bg-muted/80 text-foreground disabled:opacity-50 flex items-center gap-1"
                    >
                      {validateCoupon.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Apply"}
                    </button>
                  </div>
                )}
              </div>

              {/* Totals */}
              <div className="py-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Plan price</span>
                  <span className={cn("font-mono", appliedCoupon && "line-through text-muted-foreground")}>
                    {fmt(baseAmount)}
                  </span>
                </div>
                {appliedCoupon && (
                  <div className="flex items-center justify-between">
                    <span className="text-green-400">Discount</span>
                    <span className="font-mono text-green-400">
                      −{symbol}{appliedCoupon.discountAmount.toLocaleString(currency === "inr" ? "en-IN" : "en-US")}
                    </span>
                  </div>
                )}
                {gstEnabled && (
                  isExport ? (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">GST</span>
                      <span className="text-muted-foreground">Not applicable (export)</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">GST</span>
                      <span className="text-muted-foreground">Included where applicable</span>
                    </div>
                  )
                )}
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">Total</span>
                <span className="text-2xl font-bold font-mono text-primary">{fmt(finalAmount)}</span>
              </div>

              <button
                type="button"
                onClick={() => submit.mutate()}
                disabled={submit.isPending}
                className="w-full mt-4 py-2.5 rounded bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submit.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing…</> : <>Pay {fmt(finalAmount)}</>}
              </button>

              <p className="mt-3 text-[10px] text-muted-foreground leading-relaxed flex items-start gap-1.5">
                <Shield className="w-3 h-3 mt-0.5 shrink-0" />
                <span>
                  ALPHARAPID is a non-custodial SaaS — we never hold your funds.
                  By continuing you agree to our{" "}
                  <Link href="/terms" className="underline hover:text-foreground">Terms</Link> and{" "}
                  <Link href="/refund" className="underline hover:text-foreground">Refund Policy</Link>.
                </span>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </AppLayout>
  );
}

const inputCls =
  "w-full text-sm bg-background border border-input rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary";

function Field({
  label, required, children, className,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="text-xs text-muted-foreground block mb-1.5">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}
