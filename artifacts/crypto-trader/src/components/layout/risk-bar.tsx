import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Link } from "wouter";

const STORAGE_KEY = "alpharapid-risk-bar-dismissed";

export function RiskBar() {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setDismissed(true);
  };

  if (dismissed) return null;

  return (
    <div className="relative z-[60] bg-amber-500/10 border-b border-amber-500/25 text-amber-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-3">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
        <p className="flex-1 text-[11px] sm:text-xs leading-relaxed">
          <strong className="text-amber-300">Risk Warning:</strong>{" "}
          ALPHARAPID is automation software, not investment advice. Crypto trading involves substantial risk of loss — only trade with funds you can afford to lose. Past algorithm performance does not guarantee future results.{" "}
          <Link href="/disclaimer" className="underline hover:text-amber-100 font-medium">Read full disclaimer</Link>
        </p>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="shrink-0 p-1 rounded hover:bg-amber-500/15 text-amber-300 hover:text-amber-100 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
