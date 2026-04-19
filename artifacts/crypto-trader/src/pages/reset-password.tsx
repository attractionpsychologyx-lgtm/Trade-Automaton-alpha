import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Activity, CheckCircle2, XCircle, Eye, EyeOff } from "lucide-react";

type Status = "form" | "success" | "invalid";

export default function ResetPasswordPage() {
  const [, navigate] = useLocation();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [status, setStatus] = useState<Status>("form");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    if (!t) {
      setStatus("invalid");
    } else {
      setToken(t);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json() as { message?: string };
      if (!res.ok) {
        if (res.status === 400 || res.status === 404) {
          setStatus("invalid");
        } else {
          setError(data.message ?? "Reset failed. Please try again.");
        }
        return;
      }
      setStatus("success");
      setTimeout(() => navigate("/login"), 3000);
    } catch {
      setError("Network error. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <div className="w-8 h-8 bg-primary rounded flex items-center justify-center">
            <Activity className="w-4.5 h-4.5 text-primary-foreground" />
          </div>
          <span className="text-base font-bold text-foreground font-mono tracking-tight">ALPHARAPID</span>
        </div>

        <div className="bg-card border border-border rounded-lg p-6">
          {status === "success" && (
            <div className="text-center">
              <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-foreground mb-2">Password updated!</h1>
              <p className="text-sm text-muted-foreground mb-4">
                Your password has been changed successfully. Redirecting you to login…
              </p>
              <Link href="/login" className="text-sm text-primary hover:underline">
                Go to login now
              </Link>
            </div>
          )}

          {status === "invalid" && (
            <div className="text-center">
              <XCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-foreground mb-2">Link expired or invalid</h1>
              <p className="text-sm text-muted-foreground mb-6">
                This reset link has expired or already been used. Request a new one.
              </p>
              <Link
                href="/forgot-password"
                className="inline-block w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity text-center"
              >
                Request new reset link
              </Link>
            </div>
          )}

          {status === "form" && (
            <>
              <h1 className="text-lg font-semibold text-foreground mb-1">Set new password</h1>
              <p className="text-sm text-muted-foreground mb-5">
                Choose a strong password — at least 8 characters.
              </p>

              {error && (
                <div className="mb-4 px-3 py-2.5 bg-destructive/10 border border-destructive/20 rounded text-sm text-destructive">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder="Min. 8 characters"
                      className="w-full px-3 py-2 pr-9 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(p => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                    Confirm password
                  </label>
                  <input
                    type={showPass ? "text" : "password"}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    required
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? "Updating..." : "Update password"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
