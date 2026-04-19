import { Link, useLocation } from "wouter";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { useLogoutUser, useGetTradingStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Key,
  CreditCard,
  Activity,
  BarChart2,
  Webhook,
  LogOut,
  TrendingUp,
  Sparkles,
  Circle,
  Shield,
  Receipt,
  Settings,
  X,
} from "lucide-react";
import { NotificationBell } from "./notification-bell";

const navItems = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/trading", label: "Trading", icon: TrendingUp },
  { path: "/api-keys", label: "API Keys", icon: Key },
  { path: "/strategies", label: "Strategies", icon: Sparkles },
  { path: "/subscription", label: "Subscription", icon: CreditCard },
  { path: "/billing", label: "Billing", icon: Receipt },
  { path: "/logs/trades", label: "Trade Logs", icon: BarChart2 },
  { path: "/logs/webhooks", label: "Webhook Logs", icon: Webhook },
  { path: "/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const [location] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const logout = useLogoutUser();
  const { data: tradingStatus } = useGetTradingStatus();

  // Auto-close mobile drawer when route changes
  useEffect(() => {
    if (mobileOpen) onMobileClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        queryClient.clear();
        window.location.href = "/login";
      },
    });
  };

  return (
    <>
      {/* Backdrop on mobile */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-40"
          onClick={onMobileClose}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "bg-card border-r border-border flex flex-col shrink-0 z-50",
          // Mobile: fixed slide-in drawer
          "fixed inset-y-0 left-0 w-64 transition-transform duration-200 lg:transition-none",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          // Desktop: static, always visible
          "lg:static lg:translate-x-0 lg:w-60 lg:h-auto"
        )}
      >
        <div className="px-5 py-5 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 bg-primary rounded flex items-center justify-center">
                <Activity className="w-4 h-4 text-primary-foreground" />
              </div>
              <div>
                <span className="text-sm font-bold text-foreground tracking-tight font-mono">ALPHARAPID</span>
                <div className="flex items-center gap-1 mt-0.5">
                  <Circle
                    className={cn(
                      "w-1.5 h-1.5 fill-current",
                      tradingStatus?.enabled ? "text-green-400" : "text-muted-foreground"
                    )}
                  />
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                    {tradingStatus?.enabled ? "Live" : "Inactive"}
                  </span>
                </div>
              </div>
            </div>
            {/* Notification bell only on desktop (mobile shows it in top bar) */}
            <div className="hidden lg:block">
              <NotificationBell />
            </div>
            {/* Close button only on mobile */}
            <button
              onClick={onMobileClose}
              className="lg:hidden p-1.5 -mr-1 text-muted-foreground hover:text-foreground rounded-md hover:bg-secondary"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(({ path, label, icon: Icon }) => {
            const isActive = location.startsWith(path);
            return (
              <Link key={path} href={path}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded text-sm cursor-pointer transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-3 border-t border-border">
          <div className="px-3 py-2 mb-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium text-foreground truncate">{user?.name}</p>
              {user?.isAdmin && <Shield className="w-3 h-3 text-primary shrink-0" />}
            </div>
            <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
          </div>
          {user?.isAdmin && (
            <Link href="/admin">
              <div className="w-full flex items-center gap-3 px-3 py-2 rounded text-sm text-primary hover:bg-primary/10 transition-colors cursor-pointer mb-0.5">
                <Shield className="w-4 h-4" />
                Admin Panel
              </div>
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
