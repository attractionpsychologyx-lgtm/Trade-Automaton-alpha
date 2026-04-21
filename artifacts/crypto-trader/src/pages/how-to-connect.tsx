import { PublicLayout } from "@/components/layout/public-layout";
import { Link } from "wouter";
import {
  ArrowRight, CheckCircle2, Globe, MapPin, Shield, Zap, Clock,
  TrendingUp, Coins, ExternalLink,
} from "lucide-react";

/**
 * How to Connect — Exchange picker hub.
 *
 * Lets visitors choose which exchange they want to connect (Delta Exchange
 * India or Binance USD-M Futures), then routes them to the dedicated
 * step-by-step guide for that exchange.
 *
 * The Delta-specific guide lives at /how-to-connect-delta and the
 * Binance-specific guide lives at /how-to-connect-binance.
 */

interface ExchangeCard {
  slug: string;
  name: string;
  href: string;
  tagline: string;
  region: string;
  highlights: string[];
  bestFor: string;
  bullets: { icon: typeof Shield; text: string }[];
  accent: string;
  signupUrl: string;
}

const EXCHANGES: ExchangeCard[] = [
  {
    slug: "delta",
    name: "Delta Exchange India",
    href: "/how-to-connect-delta",
    tagline: "Indian regulated derivatives exchange",
    region: "India",
    highlights: ["INR deposits", "FIU-registered", "BTC, ETH & altcoin perps"],
    bestFor: "Traders based in India who want INR on/off-ramp and a locally-regulated platform.",
    bullets: [
      { icon: MapPin, text: "Onshore Indian platform with INR deposits" },
      { icon: Shield, text: "FIU-registered crypto exchange" },
      { icon: TrendingUp, text: "Perpetual futures with up to 100x leverage" },
      { icon: Clock, text: "Setup takes ~5 minutes" },
    ],
    accent: "from-orange-500/20 to-amber-500/5 border-orange-500/30",
    signupUrl: "https://www.delta.exchange",
  },
  {
    slug: "binance",
    name: "Binance USD-M Futures",
    href: "/how-to-connect-binance",
    tagline: "World's largest crypto exchange",
    region: "Global",
    highlights: ["USDT-margined", "Deepest liquidity", "200+ perpetual pairs"],
    bestFor: "International traders or anyone who wants the deepest liquidity and tightest spreads on USDT-margined futures.",
    bullets: [
      { icon: Globe, text: "Available in 100+ countries" },
      { icon: Coins, text: "USDT-margined perpetual futures" },
      { icon: Zap, text: "Deepest liquidity & tightest spreads" },
      { icon: Clock, text: "Setup takes ~5 minutes" },
    ],
    accent: "from-yellow-500/20 to-amber-500/5 border-yellow-500/30",
    signupUrl: "https://www.binance.com",
  },
];

function ExchangeChooserCard({ ex }: { ex: ExchangeCard }) {
  return (
    <div className={`relative border rounded-2xl p-6 sm:p-7 bg-gradient-to-br ${ex.accent} flex flex-col`}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider bg-background/60 border border-border rounded px-2 py-0.5 text-muted-foreground">
              {ex.region}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-foreground tracking-tight">{ex.name}</h2>
          <p className="text-sm text-muted-foreground mt-1">{ex.tagline}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-5">
        {ex.highlights.map((h) => (
          <span key={h} className="text-[11px] font-medium text-foreground/80 bg-background/50 border border-border rounded-full px-2.5 py-1">
            {h}
          </span>
        ))}
      </div>

      <p className="text-xs text-muted-foreground italic mb-5 leading-relaxed">
        <span className="font-semibold text-foreground/80 not-italic">Best for: </span>{ex.bestFor}
      </p>

      <ul className="space-y-2.5 mb-6">
        {ex.bullets.map((b, i) => {
          const Icon = b.icon;
          return (
            <li key={i} className="flex items-start gap-2.5 text-sm text-foreground/90">
              <Icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>{b.text}</span>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex flex-col sm:flex-row gap-2">
        <Link
          href={ex.href}
          className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold rounded-lg transition-colors shadow-lg shadow-primary/20"
        >
          View setup guide <ArrowRight className="w-4 h-4" />
        </Link>
        <a
          href={ex.signupUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-border bg-background/50 hover:bg-background text-foreground text-sm font-medium rounded-lg transition-colors"
        >
          Open <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}

export default function HowToConnectHubPage() {
  return (
    <PublicLayout>
      <section className="border-b border-border bg-gradient-to-b from-primary/5 to-transparent">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
            <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">Step-by-step setup</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight mb-4">
            How to connect your exchange
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Pick the exchange you trade on. We'll walk you through creating the API key with the right permissions, in about 5 minutes.
          </p>
        </div>
      </section>

      <section className="px-4 sm:px-6 py-10 sm:py-14">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {EXCHANGES.map((ex) => (
              <ExchangeChooserCard key={ex.slug} ex={ex} />
            ))}
          </div>

          {/* Comparison helper */}
          <div className="mt-10 border border-border rounded-2xl bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h3 className="text-sm font-bold text-foreground">Not sure which one to pick?</h3>
              <p className="text-xs text-muted-foreground mt-0.5">A quick comparison to help you decide</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/20 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="text-left px-4 py-2.5 font-medium"></th>
                    <th className="text-left px-4 py-2.5 font-medium">Delta India</th>
                    <th className="text-left px-4 py-2.5 font-medium">Binance Futures</th>
                  </tr>
                </thead>
                <tbody className="text-xs">
                  {[
                    ["Region", "India only", "Global (100+ countries)"],
                    ["Deposit currency", "INR + USDT", "USDT, USDC, BTC, etc."],
                    ["Margin asset", "USDT", "USDT (USD-M Futures)"],
                    ["Liquidity", "Good for major pairs", "Deepest in the market"],
                    ["KYC", "Indian PAN + Aadhaar", "Country-dependent"],
                    ["Setup time", "~5 minutes", "~5 minutes"],
                  ].map(([label, delta, bin]) => (
                    <tr key={label} className="border-t border-border">
                      <td className="px-4 py-2.5 font-semibold text-foreground/80 whitespace-nowrap">{label}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{delta}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{bin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Already connected CTA */}
          <div className="mt-8 text-center">
            <p className="text-sm text-muted-foreground mb-3">Already have an account on both? You can connect up to 3 exchange accounts.</p>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-sm font-semibold rounded-lg transition-colors"
            >
              Get started free <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
