import { type ReactNode } from "react";
import { Link, useLocation, Redirect } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { RiskBar } from "./risk-bar";
import { FloatingSupport } from "@/components/floating-support";
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Webhook,
  ChevronLeft,
  Shield,
  Wallet,
  Mail,
  Receipt,
  Tag,
  FileText,
  MessageSquareQuote,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/plans", label: "Plans", icon: CreditCard },
  { href: "/admin/strategy", label: "Strategy", icon: Webhook },
  { href: "/admin/payments", label: "Payments", icon: Wallet },
  { href: "/admin/email", label: "Email", icon: Mail },
  { href: "/admin/billing", label: "Billing", icon: Receipt },
  { href: "/admin/business-settings", label: "Business / Tax", icon: Receipt },
  { href: "/admin/coupons", label: "Coupons", icon: Tag },
  { href: "/admin/blog", label: "Blog", icon: FileText },
  { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { href: "/admin/faqs", label: "FAQs", icon: HelpCircle },
];

function AdminSidebar() {
  const [location] = useLocation();

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-card flex flex-col">
      <div className="h-14 flex items-center gap-2.5 px-4 border-b border-border">
        <div className="w-7 h-7 rounded bg-primary flex items-center justify-center">
          <Shield className="w-3.5 h-3.5 text-primary-foreground" />
        </div>
        <span className="text-sm font-semibold text-foreground">Admin Panel</span>
      </div>

      <nav className="flex-1 p-2 space-y-0.5">
        {navItems.map(({ href, label, icon: Icon, exact }) => {
          const isActive = exact ? location === href : location.startsWith(href);
          return (
            <Link key={href} href={href}>
              <div className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium cursor-pointer transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}>
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-2 border-t border-border">
        <Link href="/dashboard">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors">
            <ChevronLeft className="w-4 h-4" />
            Back to App
          </div>
        </Link>
      </div>
    </aside>
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Redirect to="/login" />;
  if (!user.isAdmin) return <Redirect to="/dashboard" />;

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      <RiskBar />
      <div className="flex flex-1 overflow-hidden">
        <AdminSidebar />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
      <FloatingSupport />
    </div>
  );
}
