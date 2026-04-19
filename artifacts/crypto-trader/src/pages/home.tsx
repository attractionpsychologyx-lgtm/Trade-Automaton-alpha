import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { PublicLayout } from "@/components/layout/public-layout";
import {
  Zap, Shield, TrendingUp, ArrowRight, CheckCircle2, Key,
  Webhook, BarChart2, Clock, Users, Activity, Star,
  ChevronDown, IndianRupee, DollarSign, Bot,
} from "lucide-react";
import { useState } from "react";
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

const FEATURES = [
  {
    icon: Bot,
    title: "Fully Automated Trading",
    description: "Set it and forget it. ALPHARAPID executes trades 24/7 based on real TradingView signals — no manual intervention needed.",
    color: "text-primary",
    bg: "bg-primary/10",
  },
  {
    icon: Webhook,
    title: "TradingView Webhooks",
    description: "Strategies on TradingView fire alerts that hit our server in milliseconds, triggering precise trades on Delta Exchange.",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  {
    icon: Shield,
    title: "Bank-Grade Security",
    description: "AES-256 encrypted API keys, IP whitelisting, and read-only permissions mean your funds are never at risk from us.",
    color: "text-green-400",
    bg: "bg-green-500/10",
  },
  {
    icon: TrendingUp,
    title: "Follow Pro Strategies",
    description: "Subscribe to the owner's battle-tested trading strategies. When they trade, you trade — automatically and instantly.",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
  },
  {
    icon: BarChart2,
    title: "Real-Time Monitoring",
    description: "Live trade logs, webhook logs, P&L tracking, and portfolio balance — everything in one clean dashboard.",
    color: "text-purple-400",
    bg: "bg-purple-500/10",
  },
  {
    icon: Key,
    title: "Non-Custodial",
    description: "We never hold your funds. API keys are encrypted and only used for trading — you remain in full control of your assets.",
    color: "text-red-400",
    bg: "bg-red-500/10",
  },
];

const STEPS = [
  {
    num: "01",
    icon: Key,
    title: "Connect Delta Exchange",
    desc: "Create an API key on Delta Exchange India, whitelist our server IP, and add your keys to ALPHARAPID in under 2 minutes.",
  },
  {
    num: "02",
    icon: Star,
    title: "Choose a Plan",
    desc: "Pick a subscription plan that fits your trading volume. Pay securely via UPI, bank transfer, or international payment methods.",
  },
  {
    num: "03",
    icon: Zap,
    title: "Trade Automatically",
    desc: "Enable auto-trading and relax. Every time a strategy fires, ALPHARAPID executes the trade on your account — 24/7, no breaks.",
  },
];

const FAQS = [
  {
    q: "Is ALPHARAPID safe to use?",
    a: "Yes. Your API keys are encrypted with AES-256. We only request Read and Trade permissions — never Withdraw. Our server IP is whitelisted on Delta Exchange, so only our server can use your keys. You remain in full custody of your funds at all times.",
  },
  {
    q: "What exchanges does ALPHARAPID support?",
    a: "Currently, ALPHARAPID supports Delta Exchange India. We chose Delta Exchange for its reliability, low fees, and excellent API support for automated trading.",
  },
  {
    q: "How does the strategy work?",
    a: "The platform owner runs strategies on TradingView that generate alerts via webhooks. When an alert fires, ALPHARAPID immediately executes the corresponding trade (buy/sell) on all subscribed users' accounts.",
  },
  {
    q: "Can I lose money?",
    a: "Yes. Cryptocurrency trading always involves risk of loss. ALPHARAPID automates the execution of strategies but does not guarantee profits. Only trade with funds you can afford to lose. Past strategy performance does not guarantee future results.",
  },
  {
    q: "What payment methods are accepted?",
    a: "We accept multiple payment methods including Razorpay, PayU, Stripe, PayPal, and multiple crypto payment gateways like NOWPayments and Binance Pay. All payments are securely processed and verified by our team.",
  },
  {
    q: "What happens when my subscription expires?",
    a: "When your subscription expires, auto-trading is paused. Your account data and settings are preserved. Simply renew your plan to resume automated trading. You won't lose any historical data.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-white/3 transition-colors"
      >
        <span className="text-sm font-semibold text-foreground pr-4">{q}</span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border bg-card/50">
          <p className="pt-4">{a}</p>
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
      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-20 pb-24 px-4 sm:px-6">
        {/* Background glows */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-primary/10 blur-[120px]" />
          <div className="absolute top-20 right-0 w-[300px] h-[300px] rounded-full bg-blue-500/8 blur-[80px]" />
        </div>

        <div className="max-w-4xl mx-auto text-center relative">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-xs text-primary font-medium mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            Automated Crypto Trading — Delta Exchange India
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold text-foreground mb-6 leading-[1.05] tracking-tight">
            Trade smarter,<br />
            <span className="text-primary">automatically</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            ALPHARAPID connects to your Delta Exchange account and executes the owner's TradingView strategies automatically — 24/7, with no manual effort from you.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-16">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-xl shadow-primary/30">
              Start Trading Free <ArrowRight className="w-4.5 h-4.5" />
            </Link>
            <Link href="/how-to-connect" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 text-base font-medium rounded-xl transition-colors">
              How it Works
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
            {[
              { value: "24/7", label: "Automated Trading" },
              { value: "< 1s", label: "Trade Execution" },
              { value: "AES-256", label: "Encryption" },
              { value: "100%", label: "Non-Custodial" },
            ].map(({ value, label }) => (
              <div key={label} className="border border-border bg-card/60 rounded-xl px-4 py-4 backdrop-blur-sm">
                <p className="text-xl font-bold text-primary mb-1">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-3">Simple Setup</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Up and running in 3 steps</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-6 relative">
            <div className="hidden sm:block absolute top-12 left-1/3 right-1/3 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="relative text-center">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center mx-auto mb-5 relative">
                    <Icon className="w-7 h-7 text-primary" />
                    <span className="absolute -top-2 -right-2 text-[10px] font-bold bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center">
                      {i + 1}
                    </span>
                  </div>
                  <p className="text-xs text-primary/60 font-mono font-bold mb-2">{step.num}</p>
                  <h3 className="text-base font-bold text-foreground mb-2">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
          <div className="text-center mt-10">
            <Link href="/how-to-connect" className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 font-medium transition-colors">
              Full setup guide <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6" id="features">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-3">Why ALPHARAPID</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Everything you need to trade on autopilot</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(f => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="border border-border bg-card rounded-2xl p-6 hover:border-white/15 transition-colors group">
                  <div className={`w-11 h-11 rounded-xl ${f.bg} flex items-center justify-center mb-4`}>
                    <Icon className={`w-5.5 h-5.5 ${f.color}`} />
                  </div>
                  <h3 className="text-base font-bold text-foreground mb-2">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border" id="pricing">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-3">Pricing</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Simple, transparent plans</h2>
            <p className="text-muted-foreground">No hidden fees. Cancel anytime. Multiple payment options.</p>
            {/* Currency toggle */}
            <div className="inline-flex items-center gap-1 mt-6 bg-background border border-border rounded-lg p-1">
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
            <div className="grid sm:grid-cols-3 gap-5">
              {["Basic", "Pro", "Enterprise"].map((name, i) => (
                <div key={name} className={cn("border rounded-2xl p-6 bg-card animate-pulse", i === 1 ? "border-primary/30" : "border-border")}>
                  <div className="h-4 bg-muted/40 rounded w-16 mb-4" />
                  <div className="h-8 bg-muted/40 rounded w-24 mb-2" />
                  <div className="h-3 bg-muted/30 rounded w-32 mb-6" />
                  {[1,2,3,4].map(j => <div key={j} className="h-3 bg-muted/20 rounded mb-2" />)}
                </div>
              ))}
            </div>
          ) : (
            <div className={cn("grid gap-5", activePlans.length === 1 ? "sm:grid-cols-1 max-w-xs mx-auto" : activePlans.length === 2 ? "sm:grid-cols-2 max-w-2xl mx-auto" : "sm:grid-cols-3")}>
              {activePlans.map((plan, i) => {
                const isPopular = i === 1 || (activePlans.length === 1);
                const price = currency === "inr" ? `₹${plan.priceInr.toLocaleString()}` : `$${plan.priceMonthly}`;
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "relative border rounded-2xl p-6 flex flex-col",
                      isPopular ? "border-primary/50 bg-primary/5 shadow-lg shadow-primary/10" : "border-border bg-card"
                    )}
                  >
                    {isPopular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="text-[10px] font-bold bg-primary text-primary-foreground px-3 py-1 rounded-full">MOST POPULAR</span>
                      </div>
                    )}
                    <div className="mb-6">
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
                      Get Started
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-center text-xs text-muted-foreground mt-6">
            Need help choosing a plan?{" "}
            <Link href="/how-to-connect" className="text-primary hover:underline">Learn how →</Link>
          </p>
        </div>
      </section>

      {/* ── TRUST ────────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-3">Trust & Security</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Your funds stay in your control</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { icon: Shield, title: "AES-256 Encryption", desc: "API keys are encrypted before storage using military-grade encryption." },
              { icon: Key, title: "No Withdrawal Access", desc: "We only request Read + Trade permissions. Withdrawals are always blocked." },
              { icon: Activity, title: "IP Whitelisted", desc: "Only our verified server IP can use your API key on Delta Exchange." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="border border-border bg-card rounded-2xl p-5 text-center">
                <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center mx-auto mb-4">
                  <Icon className="w-6 h-6 text-green-400" />
                </div>
                <p className="text-sm font-bold text-foreground mb-1.5">{title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-3">FAQ</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map(faq => <FaqItem key={faq.q} q={faq.q} a={faq.a} />)}
          </div>
          <div className="text-center mt-8">
            <p className="text-sm text-muted-foreground">Still have questions?{" "}
              <Link href="/contact" className="text-primary hover:underline">Contact us →</Link>
            </p>
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────── */}
      <section className="py-24 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[300px] rounded-full bg-primary/8 blur-[100px]" />
        </div>
        <div className="max-w-2xl mx-auto text-center relative">
          <h2 className="text-4xl sm:text-5xl font-extrabold text-foreground mb-5 tracking-tight">
            Ready to trade on<br /><span className="text-primary">autopilot?</span>
          </h2>
          <p className="text-muted-foreground text-lg mb-8">
            Join ALPHARAPID today. Connect your Delta Exchange account, choose a plan, and start automated trading in minutes.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold rounded-xl transition-colors shadow-xl shadow-primary/30">
              Create Free Account <ArrowRight className="w-5 h-5" />
            </Link>
            <Link href="/how-to-connect" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 text-base font-medium rounded-xl transition-colors">
              See How It Works
            </Link>
          </div>
          <p className="text-xs text-muted-foreground mt-6">No credit card required · Cancel anytime · Multiple payment options</p>
        </div>
      </section>
    </PublicLayout>
  );
}
