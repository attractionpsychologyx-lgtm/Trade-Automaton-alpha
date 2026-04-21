import { useState, type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { useAuth } from "@/lib/auth-context";
import { Redirect } from "wouter";
import { useTradeNotifications } from "@/hooks/use-trade-notifications";
import { RiskBar } from "./risk-bar";
import { Activity, Menu } from "lucide-react";
import { NotificationBell } from "./notification-bell";
import { FloatingSupport } from "@/components/floating-support";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useTradeNotifications(isAuthenticated);

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      <RiskBar />

      {/* Mobile top bar */}
      <header className="lg:hidden flex items-center justify-between px-4 h-14 border-b border-border bg-card shrink-0">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="p-2 -ml-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-primary rounded flex items-center justify-center">
            <Activity className="w-3.5 h-3.5 text-primary-foreground" />
          </div>
          <span className="text-sm font-bold text-foreground tracking-tight font-mono">ALPHARAPID</span>
        </div>
        <NotificationBell />
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
        <main className="flex-1 overflow-y-auto min-w-0">
          {children}
        </main>
      </div>
      <FloatingSupport />
    </div>
  );
}
