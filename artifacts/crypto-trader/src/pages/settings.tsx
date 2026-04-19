import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Link } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import {
  useUpdateUserProfile,
  useChangePassword,
  useGetSubscription,
  getGetCurrentUserQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  User,
  Lock,
  Mail,
  Calendar,
  CreditCard,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Receipt,
  ExternalLink,
  Save,
} from "lucide-react";

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-start gap-3">
        <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function ProfileSection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState(user?.name ?? "");
  const updateProfile = useUpdateUserProfile();

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const dirty = name.trim() !== (user?.name ?? "").trim();

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name cannot be empty");
      return;
    }
    if (trimmed.length > 80) {
      toast.error("Name is too long");
      return;
    }
    updateProfile.mutate(
      { data: { name: trimmed } },
      {
        onSuccess: async () => {
          toast.success("Profile updated");
          await queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        },
        onError: (err: any) => {
          toast.error(err?.message ?? "Failed to update profile");
        },
      }
    );
  };

  return (
    <Section
      icon={User}
      title="Profile"
      description="Your personal information shown across the platform."
    >
      <form onSubmit={onSave} className="space-y-4 max-w-md">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            Full name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            placeholder="Your name"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            Email address
          </label>
          <div className="flex items-center gap-2 px-3 py-2 bg-background/40 border border-input rounded text-sm text-muted-foreground">
            <Mail className="w-3.5 h-3.5" />
            <span className="font-mono">{user?.email}</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            To change your email, please contact support.
          </p>
        </div>
        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={!dirty || updateProfile.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {updateProfile.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save changes
          </button>
        </div>
      </form>
    </Section>
  );
}

function PasswordSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const changePassword = useChangePassword();

  const reset = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      toast.error("All fields are required");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (newPassword === currentPassword) {
      toast.error("New password must be different from current password");
      return;
    }
    changePassword.mutate(
      { data: { currentPassword, newPassword } },
      {
        onSuccess: () => {
          toast.success("Password changed successfully");
          reset();
        },
        onError: (err: any) => {
          toast.error(err?.message ?? "Failed to change password");
        },
      }
    );
  };

  const inputCls =
    "w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring";

  return (
    <Section
      icon={Lock}
      title="Password"
      description="Use a strong password that you don't reuse on other websites."
    >
      <form onSubmit={onSubmit} className="space-y-4 max-w-md">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            Current password
          </label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={inputCls}
            autoComplete="current-password"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            New password
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={inputCls}
            autoComplete="new-password"
            minLength={8}
          />
          <p className="text-[11px] text-muted-foreground mt-1.5">
            Must be at least 8 characters.
          </p>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            Confirm new password
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={inputCls}
            autoComplete="new-password"
            minLength={8}
          />
        </div>
        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={changePassword.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {changePassword.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            Change password
          </button>
        </div>
      </form>
    </Section>
  );
}

function AccountSection() {
  const { user } = useAuth();
  const { data: sub } = useGetSubscription();

  const planLabel = sub?.isSubscribed
    ? sub.plan
      ? `${sub.plan} plan`
      : "Active subscription"
    : "No active subscription";

  return (
    <Section
      icon={CreditCard}
      title="Account & subscription"
      description="Your account status and current subscription."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-background/50 border border-border rounded p-3">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            Status
          </p>
          <div className="flex items-center gap-1.5">
            {sub?.isSubscribed ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
            ) : (
              <span className="w-2 h-2 bg-muted-foreground rounded-full" />
            )}
            <p className="text-sm font-medium text-foreground">{planLabel}</p>
          </div>
        </div>

        <div className="bg-background/50 border border-border rounded p-3">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            {sub?.isSubscribed ? "Renews / expires" : "Subscription"}
          </p>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              {sub?.expiresAt ? fmtDate(sub.expiresAt) : "—"}
            </p>
          </div>
        </div>

        <div className="bg-background/50 border border-border rounded p-3">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            Member since
          </p>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              {fmtDate(user?.createdAt as any)}
            </p>
          </div>
        </div>

        <div className="bg-background/50 border border-border rounded p-3">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            Account ID
          </p>
          <p className="text-sm font-mono text-foreground">#{user?.id ?? "—"}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        <Link href="/subscription">
          <a className="inline-flex items-center gap-2 px-3 py-2 bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary text-xs font-medium rounded transition">
            <CreditCard className="w-3.5 h-3.5" />
            {sub?.isSubscribed ? "Renew or change plan" : "View plans"}
            <ExternalLink className="w-3 h-3" />
          </a>
        </Link>
        <Link href="/billing">
          <a className="inline-flex items-center gap-2 px-3 py-2 bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium rounded transition">
            <Receipt className="w-3.5 h-3.5" />
            Billing & invoices
            <ExternalLink className="w-3 h-3" />
          </a>
        </Link>
      </div>
    </Section>
  );
}

export default function SettingsPage() {
  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-6 py-6 px-4 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your profile, security, and account preferences.
          </p>
        </div>

        <ProfileSection />
        <PasswordSection />
        <AccountSection />
      </div>
    </AppLayout>
  );
}
