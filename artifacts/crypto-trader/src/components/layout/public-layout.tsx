import { type ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { Activity, Menu, X, ArrowRight, TrendingUp, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { RiskBar } from "./risk-bar";
import { FloatingSupport } from "@/components/floating-support";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/our-strategies", label: "Strategies" },
  { href: "/how-to-connect", label: "How to Connect" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

function PublicNav() {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 left-0 right-0 z-50 border-b border-white/8 bg-background/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-lg shadow-primary/30 group-hover:shadow-primary/50 transition-shadow">
              <Activity className="w-4.5 h-4.5 text-primary-foreground" />
            </div>
            <span className="text-base font-bold tracking-tight font-mono text-foreground">ALPHARAPID</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                  location === link.href
                    ? "text-foreground bg-white/8"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* CTA Buttons */}
          <div className="hidden md:flex items-center gap-2">
            <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-2">
              Sign In
            </Link>
            <Link href="/register" className="flex items-center gap-1.5 text-sm font-medium px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors shadow-lg shadow-primary/25">
              Get Started <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile toggle */}
          <button className="md:hidden p-2 text-muted-foreground hover:text-foreground" onClick={() => setMobileOpen(o => !o)}>
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/8 bg-background/95 backdrop-blur-xl px-4 py-4 space-y-1">
          {NAV_LINKS.map(link => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block px-4 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-white/5"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-white/8 flex flex-col gap-2">
            <Link href="/login" className="block px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground">Sign In</Link>
            <Link href="/register" className="block px-4 py-2.5 text-sm font-medium bg-primary text-primary-foreground rounded-lg text-center">Get Started</Link>
          </div>
        </div>
      )}
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="border-t border-white/8 bg-background mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand */}
          <div className="md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 bg-primary rounded flex items-center justify-center">
                <Activity className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-bold font-mono text-sm text-foreground">ALPHARAPID</span>
            </Link>
            <p className="text-xs text-muted-foreground leading-relaxed">
              SaaS subscription software for automating trade execution on third-party crypto exchanges via official API. Software vendor — not a broker, custodian, or investment advisor.
            </p>
          </div>
          {/* Platform */}
          <div>
            <p className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">Platform</p>
            <ul className="space-y-2">
              {[
                { href: "/#features", label: "Features" },
                { href: "/#pricing", label: "Pricing" },
                { href: "/our-strategies", label: "Strategies" },
                { href: "/how-to-connect", label: "How to Connect" },
                { href: "/blog", label: "Blog" },
              ].map(l => (
                <li key={l.href}>
                  <Link href={l.href} className="text-xs text-muted-foreground hover:text-foreground transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          {/* Legal */}
          <div>
            <p className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">Legal</p>
            <ul className="space-y-2">
              {[
                { href: "/terms", label: "Terms & Conditions" },
                { href: "/privacy", label: "Privacy Policy" },
                { href: "/refund", label: "Refund & Cancellation" },
                { href: "/disclaimer", label: "Risk Disclaimer" },
                { href: "/aml-kyc", label: "AML & KYC Policy" },
                { href: "/cookies", label: "Cookie Policy" },
              ].map(l => (
                <li key={l.href}>
                  <Link href={l.href} className="text-xs text-muted-foreground hover:text-foreground transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          {/* Support */}
          <div>
            <p className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">Support</p>
            <ul className="space-y-2">
              {[
                { href: "/contact", label: "Contact Us" },
                { href: "/how-to-connect", label: "Getting Started" },
              ].map(l => (
                <li key={l.href}>
                  <Link href={l.href} className="text-xs text-muted-foreground hover:text-foreground transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/8 pt-6 space-y-3">
          <div className="text-center sm:text-left text-xs text-muted-foreground leading-relaxed">
            <p className="font-semibold text-foreground">ALPHARAPID — Trading Automation Software (SaaS)</p>
            <p>Jai Mala Niwas, Ward No. 17, Gautam Nagar, Saharsa, Bihar, India 852201</p>
            <p>Support: <a href="mailto:support@alpharapid.com" className="hover:text-foreground underline">support@alpharapid.com</a></p>
            <p className="mt-1">
              ALPHARAPID is a software vendor only. We do not provide financial, investment, brokerage, or tax advice and we do not hold user funds.
              All trades execute on third-party exchanges via API keys controlled by the user.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/5">
            <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} ALPHARAPID. All rights reserved.</p>
            <p className="text-xs text-muted-foreground">For educational and automation purposes only · Not investment advice</p>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground/70 leading-relaxed text-center mt-4 max-w-3xl mx-auto">
          <strong className="text-amber-400/80">Risk warning:</strong> Cryptocurrency trading involves substantial risk and may not be suitable for all investors.
          You may lose some or all of your invested capital. ALPHARAPID provides automation software only and does not provide financial, investment, or tax advice.
          Past performance of any algorithm is not a reliable indicator of future results. Read our{" "}
          <Link href="/disclaimer" className="underline hover:text-foreground">full risk disclaimer</Link> before using the service.
        </p>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <RiskBar />
      <PublicNav />
      <main className="flex-1">
        {children}
      </main>
      <PublicFooter />
      <FloatingSupport />
    </div>
  );
}
