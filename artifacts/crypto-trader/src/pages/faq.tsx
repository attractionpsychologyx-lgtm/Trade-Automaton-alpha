import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { PublicLayout } from "@/components/layout/public-layout";
import { ChevronDown, HelpCircle, MessageCircle, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

interface PublicFaq {
  id: number;
  category: string | null;
  question: string;
  answer: string;
}

function FaqRow({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-border rounded-xl overflow-hidden bg-card/40">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 text-left hover:bg-white/3 transition-colors"
      >
        <span className="text-sm font-semibold text-foreground">{q}</span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-4 sm:px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border">
          <p className="pt-3 whitespace-pre-line">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function FaqPage() {
  const { data: faqs = [], isLoading } = useQuery<PublicFaq[]>({
    queryKey: ["public-faqs"],
    queryFn: async () => {
      const res = await fetch("/api/public/faqs");
      if (!res.ok) throw new Error("Failed to load FAQs");
      const j = await res.json();
      return Array.isArray(j) ? j : (j?.faqs ?? []);
    },
    staleTime: 300_000,
  });

  // Group by category. Items with no category fall under "General".
  const grouped = useMemo(() => {
    const map = new Map<string, PublicFaq[]>();
    for (const f of faqs) {
      const key = f.category?.trim() || "General";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(f);
    }
    return Array.from(map.entries());
  }, [faqs]);

  return (
    <PublicLayout>
      <section className="px-4 sm:px-6 pt-12 sm:pt-20 pb-10 max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-xs text-primary font-medium mb-5">
            <HelpCircle className="w-3.5 h-3.5" /> Help Center
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight mb-4">
            Frequently asked questions
          </h1>
          <p className="text-base text-muted-foreground">
            Everything you need to know about ALPHARAPID. Can't find your answer?{" "}
            <Link href="/contact" className="text-primary hover:underline">Contact us</Link>.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1,2,3,4,5].map(i => <div key={i} className="h-14 bg-card border border-border rounded-xl animate-pulse" />)}
          </div>
        ) : faqs.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl p-12 text-center">
            <HelpCircle className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No FAQs published yet. Check back soon.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(([category, items]) => (
              <div key={category}>
                <h2 className="text-xs uppercase tracking-wider text-primary font-semibold mb-3 px-1">{category}</h2>
                <div className="space-y-2">
                  {items.map(f => <FaqRow key={f.id} q={f.question} a={f.answer} />)}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-12 border border-border rounded-2xl p-6 sm:p-8 bg-card/40 relative">
          <a
            href="tel:+919540271903"
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors text-xs font-mono font-semibold"
            title="Call support"
          >
            <Phone className="w-3.5 h-3.5" />
            +91 95402 71903
          </a>
          <div className="text-center">
            <MessageCircle className="w-8 h-8 text-primary mx-auto mb-3" />
            <h3 className="text-lg font-bold text-foreground mb-1">Still have questions?</h3>
            <p className="text-sm text-muted-foreground mb-4">Our team usually replies within a few hours.</p>
            <Link href="/contact" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold rounded-lg transition-colors">
              Contact support
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
