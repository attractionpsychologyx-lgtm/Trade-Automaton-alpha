import { PublicLayout } from "@/components/layout/public-layout";
import { Link } from "wouter";
import {
  Key, Shield, Zap, CheckCircle2, ArrowRight, Copy, ExternalLink,
  AlertTriangle, Info, ChevronRight, User, Settings, TrendingUp,
} from "lucide-react";
import { useState } from "react";

function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="flex items-center justify-between w-full bg-background border border-border rounded-lg px-4 py-2.5 text-left group hover:border-primary/50 transition-colors"
    >
      <code className="text-sm font-mono text-primary">{text}</code>
      <div className="ml-3 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors">
        {copied ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
      </div>
    </button>
  );
}

const STEPS = [
  {
    number: "01",
    icon: User,
    title: "Create your ALPHARAPID account",
    description: "Sign up for a free account. You'll receive a verification email — click the link to verify and activate your account.",
    actions: [
      { label: "Create Account", href: "/register", primary: true },
      { label: "Already have one? Sign In", href: "/login", primary: false },
    ],
    tip: null,
  },
  {
    number: "02",
    icon: Settings,
    title: "Log in to Delta Exchange",
    description: "Go to Delta Exchange India and navigate to your API settings. You'll create a new API key pair specifically for ALPHARAPID.",
    subSteps: [
      'Visit delta.exchange and log in to your account',
      'Click your profile icon → "API Keys" or go to Account Settings',
      'Click "Create API Key"',
      'Give it a name like "ALPHARAPID Bot"',
    ],
    actions: [
      { label: "Open Delta Exchange", href: "https://www.delta.exchange", primary: true, external: true },
    ],
    tip: null,
  },
  {
    number: "03",
    icon: Shield,
    title: "Whitelist our server IP",
    description: "When creating your API key on Delta Exchange, you must whitelist our server IP address. This is a critical security step — it ensures only our server can use your API key.",
    highlight: true,
    ipNote: true,
    tip: "You can find the exact current IP address on your ALPHARAPID API Keys page after logging in.",
  },
  {
    number: "04",
    icon: Key,
    title: "Set API key permissions",
    description: "Configure the correct permissions for your API key. For automated trading, you need:",
    permissions: [
      { name: "Read", required: true, note: "To read balances and positions" },
      { name: "Trade", required: true, note: "To place buy and sell orders" },
      { name: "Withdraw", required: false, note: "NOT required — never enable this" },
    ],
    warning: "Never enable Withdraw permissions on your trading API key. ALPHARAPID only needs Read and Trade permissions.",
    tip: null,
  },
  {
    number: "05",
    icon: Key,
    title: "Add your API keys to ALPHARAPID",
    description: "Copy your API Key and API Secret from Delta Exchange and add them to ALPHARAPID.",
    subSteps: [
      'Log in to ALPHARAPID → go to "API Keys" in the sidebar',
      'Click "Add API Key"',
      'Paste your Delta Exchange API Key and Secret',
      'Click "Save" — keys are encrypted before storage',
    ],
    actions: [
      { label: "Go to API Keys", href: "/api-keys", primary: true },
    ],
    tip: "Your keys are encrypted with AES-256 and never shared with anyone.",
  },
  {
    number: "06",
    icon: TrendingUp,
    title: "Subscribe and start trading",
    description: "Choose a subscription plan that fits your needs. Once subscribed, your account will automatically follow the owner's trading strategies and execute trades on your behalf.",
    subSteps: [
      'Go to "Subscription" in the sidebar',
      'Choose your plan (Basic, Pro, or Enterprise)',
      'Complete payment via your preferred method',
      'Go to "Trading" → Enable auto-trading',
      'Sit back and let ALPHARAPID trade for you',
    ],
    actions: [
      { label: "View Plans", href: "/subscription", primary: true },
    ],
    tip: null,
  },
];

export default function HowToConnectPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="py-20 px-4 sm:px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-2xl mx-auto relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary font-medium mb-5">
            <Zap className="w-3.5 h-3.5" />
            Getting Started
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-4 tracking-tight">
            How to <span className="text-primary">Connect</span><br />Delta Exchange
          </h1>
          <p className="text-muted-foreground text-lg">
            Follow these 6 steps to connect your Delta Exchange account and start automated trading in minutes.
          </p>
        </div>
      </section>

      {/* Progress indicator */}
      <div className="px-4 sm:px-6 mb-10">
        <div className="max-w-3xl mx-auto flex items-center justify-center gap-1 flex-wrap">
          {STEPS.map((step, i) => (
            <div key={step.number} className="flex items-center gap-1">
              <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-xs font-bold text-primary">
                {step.number}
              </div>
              {i < STEPS.length - 1 && <ChevronRight className="w-3 h-3 text-muted-foreground/40" />}
            </div>
          ))}
        </div>
      </div>

      {/* Steps */}
      <section className="pb-20 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className={`border rounded-2xl p-6 sm:p-8 ${step.highlight ? "border-primary/30 bg-primary/5" : "border-border bg-card"}`}
              >
                <div className="flex items-start gap-5">
                  <div className="shrink-0">
                    <div className="w-12 h-12 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                      <Icon className="w-6 h-6 text-primary" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold text-primary/60 font-mono">STEP {step.number}</span>
                    </div>
                    <h2 className="text-xl font-bold text-foreground mb-3">{step.title}</h2>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-4">{step.description}</p>

                    {step.ipNote && (
                      <div className="mb-4 space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">You'll enter this in the "IP Whitelist" field on Delta Exchange:</p>
                        <div className="flex items-center gap-2 p-3 bg-background border border-primary/20 rounded-lg">
                          <Info className="w-4 h-4 text-primary shrink-0" />
                          <p className="text-sm text-muted-foreground">
                            Find the exact current IP on{" "}
                            <Link href="/api-keys" className="text-primary hover:underline">your API Keys page</Link>
                            {" "}after logging in — click the refresh button to get the latest address.
                          </p>
                        </div>
                      </div>
                    )}

                    {step.subSteps && (
                      <ol className="space-y-2 mb-4">
                        {step.subSteps.map((s, i) => (
                          <li key={i} className="flex items-start gap-3 text-sm text-muted-foreground">
                            <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-foreground shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            {s}
                          </li>
                        ))}
                      </ol>
                    )}

                    {step.permissions && (
                      <div className="mb-4 border border-border rounded-lg overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-muted/30">
                              <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Permission</th>
                              <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Required?</th>
                              <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Purpose</th>
                            </tr>
                          </thead>
                          <tbody>
                            {step.permissions.map(p => (
                              <tr key={p.name} className="border-t border-border">
                                <td className="px-4 py-2.5 font-medium text-foreground text-sm">{p.name}</td>
                                <td className="px-4 py-2.5">
                                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${p.required ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400"}`}>
                                    {p.required ? "YES" : "NO"}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-xs text-muted-foreground">{p.note}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {step.warning && (
                      <div className="mb-4 flex items-start gap-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-red-400">{step.warning}</p>
                      </div>
                    )}

                    {step.tip && (
                      <div className="mb-4 flex items-start gap-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-blue-400">{step.tip}</p>
                      </div>
                    )}

                    {step.actions && (
                      <div className="flex flex-wrap gap-2">
                        {step.actions.map(action => (
                          action.external ? (
                            <a
                              key={action.label}
                              href={action.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg transition-colors ${
                                action.primary
                                  ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                                  : "border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                              }`}
                            >
                              {action.label} <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <Link
                              key={action.label}
                              href={action.href}
                              className={`inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg transition-colors ${
                                action.primary
                                  ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                                  : "border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                              }`}
                            >
                              {action.label} <ArrowRight className="w-3 h-3" />
                            </Link>
                          )
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Done CTA */}
          <div className="border border-primary/30 bg-primary/5 rounded-2xl p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-green-500/15 border border-green-500/30 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-7 h-7 text-green-400" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">You're all set!</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Once connected, ALPHARAPID will automatically execute trades based on the owner's TradingView strategies. You can monitor everything in real-time from your dashboard.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/register" className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold rounded-lg transition-colors">
                Get Started Free <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/contact" className="inline-flex items-center justify-center gap-2 px-6 py-2.5 border border-border text-muted-foreground hover:text-foreground text-sm font-medium rounded-lg transition-colors">
                Need Help?
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
