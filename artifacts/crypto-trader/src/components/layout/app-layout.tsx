import { type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { useAuth } from "@/lib/auth-context";
import { Redirect } from "wouter";
import { useTradeNotifications } from "@/hooks/use-trade-notifications";
import { RiskBar } from "./risk-bar";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isAuthenticated, isLoading } = useAuth();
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
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
