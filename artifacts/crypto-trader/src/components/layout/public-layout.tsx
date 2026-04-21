import { type ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { Activity, Menu, X, ArrowRight, TrendingUp, ChevronRight, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { RiskBar } from "./risk-bar";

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
        <div className="border-t border-white/8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} ALPHARAPID. All rights reserved.</p>
          <p className="text-xs text-muted-foreground">Algo trading software · Not investment advice</p>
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

function FloatingSupportButton() {
  // WhatsApp/phone bubble pinned to the bottom-right corner of every page —
  // mirrors the chat-bubble UX from major SaaS sites (e.g. MilesWeb).
  // The +91 number routes the user straight into WhatsApp.
  const phone = "919540271903";
  const message = encodeURIComponent("Hi ALPHARAPID team — I need help with");
  return (
    <a
      href={`https://wa.me/${phone}?text=${message}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 group"
    >
      <span className="absolute inset-0 rounded-full bg-green-500/40 animate-ping" aria-hidden />
      <span className="relative flex items-center justify-center w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg shadow-green-500/40 hover:scale-110 transition-transform">
        <svg viewBox="0 0 32 32" className="w-7 h-7" fill="currentColor" aria-hidden>
          <path d="M19.11 17.205c-.372 0-1.088 1.39-1.518 1.39-.063 0-.124-.029-.183-.062-.41-.231-1.616-.736-2.876-2.142-.42-.467-.85-.946-1.05-1.534-.069-.207-.05-.293.105-.448.182-.18.39-.376.566-.6.106-.135.21-.26.31-.408.067-.103.108-.17.129-.207.105-.198.026-.428-.073-.62-.05-.097-.42-1.018-.583-1.418-.156-.392-.31-.343-.428-.347a1.78 1.78 0 0 0-.379-.046c-.118 0-.31.045-.477.224-.166.18-.642.628-.642 1.526 0 .894.659 1.755.755 1.875.094.12 1.293 2.062 3.176 2.812.766.301 1.353.477 1.815.616.762.244 1.456.21 2.005.128.612-.094 1.873-.766 2.139-1.501.265-.737.265-1.366.184-1.501-.083-.135-.305-.218-.677-.397-.372-.18-1.873-.928-2.166-1.034-.296-.107-.51-.16-.722.16-.213.318-.823 1.034-.926 1.146-.103.112-.211.124-.385.045Z"/>
          <path d="M27.122 4.85A15.464 15.464 0 0 0 16.045.207C7.522.207.572 7.156.57 15.682a15.41 15.41 0 0 0 2.092 7.752L.43 31.793l8.547-2.245a15.484 15.484 0 0 0 7.066 1.808h.006c8.524 0 15.476-6.95 15.479-15.477a15.45 15.45 0 0 0-4.406-10.83Zm-11.077 23.81h-.005a12.85 12.85 0 0 1-6.55-1.795l-.469-.28-4.86 1.276 1.298-4.74-.305-.487a12.823 12.823 0 0 1-1.965-6.85c.002-7.083 5.766-12.847 12.86-12.847a12.78 12.78 0 0 1 9.094 3.764 12.766 12.766 0 0 1 3.766 9.094c-.003 7.083-5.768 12.866-12.864 12.866Z"/>
        </svg>
      </span>
      <span className="absolute right-16 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border text-xs font-medium text-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg pointer-events-none">
        <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
        +91 95402 71903
      </span>
    </a>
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
      <FloatingSupportButton />
    </div>
  );
}
