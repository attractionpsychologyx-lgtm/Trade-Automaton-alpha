import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState } from "react";
import { PublicLayout } from "@/components/layout/public-layout";
import {
  Zap, Shield, ArrowRight, CheckCircle2, Key, Bot,
  ChevronDown, IndianRupee, DollarSign,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ApiPlan {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  priceMonthly: number;
  priceInr: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
}

const STEPS = [
  { icon: Key, title: "Connect exchange", desc: "Add a trade-only API key in 2 minutes." },
  { icon: Zap, title: "Pick a plan", desc: "Subscribe by card, UPI or crypto." },
  { icon: Bot, title: "Turn it on", desc: "Automation runs 24/7 in the background." },
];

const FEATURES = [
  { title: "Works with every major exchange", desc: "Binance, Bybit, OKX, Kraken, Coinbase, Delta, MEXC, KuCoin and more." },
  { title: "100% non-custodial", desc: "Your funds stay on your exchange. We have zero withdrawal access." },
  { title: "Bank-grade security", desc: "AES-256 encrypted API keys with IP whitelisting." },
  { title: "Real-time monitoring", desc: "Live trades, P&L and portfolio analytics in one dashboard." },
];

const FAQS = [
  { q: "What is ALPHARAPID?", a: "A monthly SaaS subscription that automates repetitive trade-execution tasks on the exchange you already use. We're a software vendor, not a broker or fund." },
  { q: "Is my money safe?", a: "Yes. Funds never leave your exchange. API keys are AES-256 encrypted and limited to Read + Trade — never Withdraw." },
  { q: "Which exchanges are supported?", a: "All major centralized exchanges: Binance, Bybit, OKX, Kraken, Coinbase, MEXC, KuCoin, Delta, Bitget and more." },
  { q: "Can I cancel anytime?", a: "Yes. Cancel from your dashboard. Your settings and history are preserved if you ever come back." },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 sm:px-5 py-3.5 text-left hover:bg-white/3 transition-colors"
      >
        <span className="text-sm font-semibold text-foreground pr-4">{q}</span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-4 sm:px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border bg-card/50">
          <p className="pt-3">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  const [currency, setCurrency] = useState<"inr" | "usd">("inr");

  const { data: plans = [] } = useQuery<ApiPlan[]>({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await fetch("/api/plans");
      if (!res.ok) throw new Error("Failed to load plans");
      return res.json() as Promise<ApiPlan[]>;
    },
    staleTime: 300_000,
  });

  const activePlans = plans.filter(p => p.isActive);

  return (
    <PublicLayout>
      {/* ── HERO ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[100px]" />
        </div>

        <div className="max-w-3xl mx-auto text-center relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-[11px] sm:text-xs text-primary font-medium mb-6 sm:mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            Crypto trading on autopilot
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-foreground mb-5 sm:mb-6 leading-[1.1] tracking-tight">
            Trade crypto<br />
            <span className="text-primary">while you sleep.</span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto mb-8 sm:mb-10 leading-relaxed">
            Connect your exchange, pick a strategy, and let ALPHARAPID handle the trades for you — 24/7.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto sm:max-w-none">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-xl shadow-primary/30">
              Get started free <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="#pricing" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 text-base font-medium rounded-xl transition-colors">
              See pricing
            </Link>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 border-t border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-10 sm:mb-12">
            Up and running in 3 steps
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="flex sm:flex-col items-start sm:items-center sm:text-center gap-4 sm:gap-0">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center sm:mb-4 relative shrink-0">
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    <span className="absolute -top-1.5 -right-1.5 text-[10px] font-bold bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center">
                      {i + 1}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground mb-1">{step.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-10 sm:mb-12">
            Why ALPHARAPID
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {FEATURES.map(f => (
              <div key={f.title} className="flex gap-3 sm:gap-4 border border-border bg-card rounded-2xl p-4 sm:p-5">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm sm:text-base font-bold text-foreground mb-1">{f.title}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6" id="pricing">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">Simple pricing</h2>
            <p className="text-sm sm:text-base text-muted-foreground">No hidden fees. Cancel anytime.</p>
            <div className="inline-flex items-center gap-1 mt-5 bg-background border border-border rounded-lg p-1">
              <button
                onClick={() => setCurrency("inr")}
                className={cn("flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-md transition-colors", currency === "inr" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <IndianRupee className="w-3 h-3" /> INR
              </button>
              <button
                onClick={() => setCurrency("usd")}
                className={cn("flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-md transition-colors", currency === "usd" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <DollarSign className="w-3 h-3" /> USD
              </button>
            </div>
          </div>

          {activePlans.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
              {["Basic", "Pro", "Enterprise"].map((name, i) => (
                <div key={name} className={cn("border rounded-2xl p-5 bg-card animate-pulse", i === 1 ? "border-primary/30" : "border-border")}>
                  <div className="h-4 bg-muted/40 rounded w-16 mb-4" />
                  <div className="h-8 bg-muted/40 rounded w-24 mb-2" />
                  <div className="h-3 bg-muted/30 rounded w-32 mb-6" />
                  {[1, 2, 3, 4].map(j => <div key={j} className="h-3 bg-muted/20 rounded mb-2" />)}
                </div>
              ))}
            </div>
          ) : (
            <div className={cn(
              "grid gap-4 sm:gap-5",
              activePlans.length === 1 ? "max-w-xs mx-auto" :
                activePlans.length === 2 ? "grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto" :
                  "grid-cols-1 sm:grid-cols-3"
            )}>
              {activePlans.map((plan, i) => {
                const isPopular = i === 1 || activePlans.length === 1;
                const price = currency === "inr" ? `₹${plan.priceInr.toLocaleString()}` : `$${plan.priceMonthly}`;
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "relative border rounded-2xl p-5 sm:p-6 flex flex-col",
                      isPopular ? "border-primary/50 bg-primary/5 shadow-lg shadow-primary/10" : "border-border bg-card"
                    )}
                  >
                    {isPopular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="text-[10px] font-bold bg-primary text-primary-foreground px-3 py-1 rounded-full">POPULAR</span>
                      </div>
                    )}
                    <div className="mb-5">
                      <p className="text-sm font-bold text-foreground mb-2">{plan.name}</p>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold text-foreground">{price}</span>
                        <span className="text-sm text-muted-foreground">/ {plan.durationDays}d</span>
                      </div>
                      {plan.description && <p className="text-xs text-muted-foreground mt-2">{plan.description}</p>}
                    </div>
                    <ul className="space-y-2.5 flex-1 mb-6">
                      {plan.features.map((f, fi) => (
                        <li key={fi} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                          <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/register"
                      className={cn(
                        "block text-center py-2.5 rounded-xl text-sm font-semibold transition-colors",
                        isPopular
                          ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                          : "border border-border hover:border-primary/50 text-foreground hover:bg-primary/5"
                      )}
                    >
                      Get started
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────── */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-8 sm:mb-10">
            Frequently asked
          </h2>
          <div className="space-y-3">
            {FAQS.map(faq => <FaqItem key={faq.q} q={faq.q} a={faq.a} />)}
          </div>
          <p className="text-center text-sm text-muted-foreground mt-8">
            Need more help?{" "}
            <Link href="/contact" className="text-primary hover:underline">Contact us →</Link>
          </p>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────── */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[400px] h-[250px] rounded-full bg-primary/10 blur-[100px]" />
        </div>
        <div className="max-w-xl mx-auto text-center relative">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground mb-4 tracking-tight">
            Start trading on autopilot.
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg mb-7">
            Free account. Cancel anytime. Your funds never leave your exchange.
          </p>
          <Link href="/register" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-xl shadow-primary/30">
            Create free account <ArrowRight className="w-5 h-5" />
          </Link>
          <p className="text-xs text-muted-foreground/70 mt-5 flex items-center justify-center gap-1.5">
            <Shield className="w-3 h-3" /> Non-custodial · AES-256 encrypted
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
