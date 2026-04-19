import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { PublicLayout } from "@/components/layout/public-layout";
import {
  Zap, Shield, TrendingUp, ArrowRight, CheckCircle2, Key,
  Webhook, BarChart2, Globe, Activity, Star,
  ChevronDown, IndianRupee, DollarSign, Bot, Cpu,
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
    icon: Cpu,
    title: "Subscription Software",
    description: "ALPHARAPID is a monthly SaaS subscription, just like Netflix or Notion. Pay a fixed fee, get access to the automation tool. No commission, no profit-sharing, no hidden charges.",
    color: "text-primary",
    bg: "bg-primary/10",
  },
  {
    icon: Bot,
    title: "Set-and-Forget Automation",
    description: "Eliminate the busywork of manual order placement. Our software runs in the background and executes pre-configured logic on your exchange via official API — saving you hours every day.",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  {
    icon: Globe,
    title: "Works With All Major Exchanges",
    description: "Connect Binance, Bybit, OKX, Kraken, Coinbase, MEXC, BitMEX, KuCoin, Delta, and more. One platform, every exchange, one unified dashboard.",
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
  },
  {
    icon: Shield,
    title: "Bank-Grade Security",
    description: "AES-256 encrypted API keys, IP whitelisting, and trade-only permissions. Your funds never leave your exchange — we have zero withdrawal access.",
    color: "text-green-400",
    bg: "bg-green-500/10",
  },
  {
    icon: BarChart2,
    title: "Real-Time Monitoring",
    description: "Live trade logs, signal logs, P&L tracking, and portfolio analytics — every action our algo takes on your account is visible in one clean dashboard.",
    color: "text-purple-400",
    bg: "bg-purple-500/10",
  },
  {
    icon: Key,
    title: "100% Non-Custodial",
    description: "We never hold your funds. Your money stays in your exchange wallet at all times — you remain in full control of your assets, period.",
    color: "text-red-400",
    bg: "bg-red-500/10",
  },
];

const STEPS = [
  {
    num: "01",
    icon: Key,
    title: "Connect Your Exchange",
    desc: "Create a trade-only API key on any supported exchange (Binance, Bybit, OKX, Kraken, Delta, and more), whitelist our server IP, and add it to ALPHARAPID in under 2 minutes.",
  },
  {
    num: "02",
    icon: Star,
    title: "Choose a Plan",
    desc: "Pick a subscription plan that fits your trading volume. Pay securely via card, UPI, bank transfer, PayPal, or crypto. Cancel any time.",
  },
  {
    num: "03",
    icon: Zap,
    title: "Activate the Software",
    desc: "Toggle automation on from your dashboard. The software runs in the background and executes the configured trade logic on your exchange via official API.",
  },
];

const FAQS = [
  {
    q: "What is ALPHARAPID?",
    a: "ALPHARAPID is a Software-as-a-Service (SaaS) subscription that automates repetitive trade-execution tasks on third-party crypto exchanges. We sell monthly access to our automation tool — we are a software vendor, not an investment platform, broker, or financial advisor.",
  },
  {
    q: "Are you a financial / investment service?",
    a: "No. ALPHARAPID is a software product. We do not provide investment advice, do not manage funds, do not execute trades on our own behalf, and are not registered as a broker, exchange, or investment advisor in any jurisdiction. Users are solely responsible for their own trading decisions, risk management, and regulatory compliance.",
  },
  {
    q: "Which exchanges does ALPHARAPID support?",
    a: "ALPHARAPID is exchange-agnostic. The software connects to all major centralized crypto exchanges via their official public APIs, including Binance, Bybit, OKX, Kraken, Coinbase, MEXC, BitMEX, KuCoin, Delta, Bitget, and more.",
  },
  {
    q: "What does the software actually do?",
    a: "The software automates execution of pre-configured trading logic on your exchange account. Instead of manually placing orders, you configure parameters once and the software handles repetitive tasks like order placement, position sizing, and exit management — using your exchange's official API.",
  },
  {
    q: "Is ALPHARAPID safe to use?",
    a: "Yes. Your API keys are encrypted with AES-256 before storage. We only request Read and Trade permissions — never Withdrawal access. Our server's IP is whitelisted on your exchange so only our verified server can use your keys. You remain in full custody of your funds at all times.",
  },
  {
    q: "Can I lose money?",
    a: "Yes. All cryptocurrency trading involves risk of loss, and algorithmic trading is no exception. ALPHARAPID automates execution but does not guarantee profits. Only trade with funds you can afford to lose. Past algorithm performance does not guarantee future results.",
  },
  {
    q: "What payment methods are accepted?",
    a: "We accept Stripe, PayPal, Razorpay, PayU, UPI, bank transfer, and multiple crypto payment options including NOWPayments and Binance Pay. All payments are securely processed and your subscription is activated automatically.",
  },
  {
    q: "What happens when my subscription expires?",
    a: "When your subscription expires, auto-trading is paused but your account, settings, and historical data are preserved. Simply renew your plan to resume automated trading immediately — nothing is lost.",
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
            SaaS Subscription · Trading Automation Software · Works With Every Major Exchange
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold text-foreground mb-6 leading-[1.05] tracking-tight">
            Trading automation,<br />
            <span className="text-primary">delivered as software.</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            ALPHARAPID is a SaaS subscription tool that automates repetitive trade-execution tasks
            on the crypto exchange you already use. Connect Binance, Bybit, OKX, Kraken, Delta, or any major exchange via official API — our software handles the busywork, you stay in control.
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
              { value: "SaaS", label: "Monthly Subscription" },
              { value: "10+", label: "Exchanges Supported" },
              { value: "AES-256", label: "Key Encryption" },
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

      {/* ── EXCHANGES STRIP ──────────────────────────────────────────────── */}
      <section className="py-10 px-4 sm:px-6 border-y border-border bg-card/30">
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-5">
            Plug ALPHARAPID into the exchange you already use
          </p>
          <div className="flex flex-wrap justify-center items-center gap-x-8 gap-y-3 text-sm sm:text-base font-semibold text-foreground/80">
            {["Binance", "Bybit", "OKX", "Kraken", "Coinbase", "MEXC", "BitMEX", "KuCoin", "Delta", "Bitget"].map(name => (
              <span key={name} className="hover:text-primary transition-colors">{name}</span>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground/70 mt-4">
            More integrations added regularly. Don't see yours? <Link href="/contact" className="text-primary hover:underline">Request an exchange →</Link>
          </p>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6">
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
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border" id="features">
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
      <section className="py-20 px-4 sm:px-6" id="pricing">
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
      <section className="py-20 px-4 sm:px-6 bg-card/30 border-y border-border">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-3">Trust & Security</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Your funds stay in your control</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { icon: Shield, title: "AES-256 Encryption", desc: "API keys are encrypted before storage using military-grade encryption — even we cannot read them in plain text." },
              { icon: Key, title: "No Withdrawal Access", desc: "We only request Read + Trade permissions on your exchange. Withdrawals are always blocked at the API level." },
              { icon: Activity, title: "IP Whitelisted", desc: "Only our verified server IP is allowed to use your API key on your exchange — no one else can act on your behalf." },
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
            Try the automation<br /><span className="text-primary">software today.</span>
          </h2>
          <p className="text-muted-foreground text-lg mb-8">
            Subscribe to ALPHARAPID, connect your exchange via API, and let the software handle the repetitive tasks. Standard monthly plans, cancel anytime.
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
          <p className="text-[11px] text-muted-foreground/70 mt-3 max-w-md mx-auto">
            By signing up you agree to our <Link href="/terms" className="text-primary hover:underline">Terms</Link>,{" "}
            <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>,{" "}
            <Link href="/refund" className="text-primary hover:underline">Refund Policy</Link>, and{" "}
            <Link href="/disclaimer" className="text-primary hover:underline">Risk Disclaimer</Link>.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
