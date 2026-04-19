import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Activity, CheckCircle2, XCircle, Loader2, Mail } from "lucide-react";
import { Link } from "wouter";

type Status = "verifying" | "success" | "already_verified" | "error";

export default function VerifyEmailPage() {
  const [location] = useLocation();
  const [status, setStatus] = useState<Status>("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token) {
      setStatus("error");
      setMessage("No verification token found in the link. Please use the link from your email.");
      return;
    }

    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
      credentials: "include",
    })
      .then(async (res) => {
        const data = await res.json() as { message?: string; alreadyVerified?: boolean; error?: string };
        if (res.ok) {
          if (data.alreadyVerified) {
            setStatus("already_verified");
          } else {
            setStatus("success");
          }
          setMessage(data.message ?? "");
        } else {
          setStatus("error");
          setMessage(data.message ?? "Verification failed. Please try again.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error. Please check your connection and try again.");
      });
  }, [location]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <div className="w-8 h-8 bg-primary rounded flex items-center justify-center">
            <Activity className="w-4.5 h-4.5 text-primary-foreground" />
          </div>
          <span className="text-base font-bold text-foreground font-mono tracking-tight">ALPHARAPID</span>
        </div>

        <div className="bg-card border border-border rounded-lg p-8 text-center">
          {status === "verifying" && (
            <>
              <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-foreground mb-2">Verifying your email...</h1>
              <p className="text-sm text-muted-foreground">Please wait a moment.</p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-foreground mb-2">Email verified!</h1>
              <p className="text-sm text-muted-foreground mb-6">{message}</p>
              <Link
                href="/dashboard"
                className="inline-block w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity text-center"
              >
                Go to Dashboard
              </Link>
            </>
          )}

          {status === "already_verified" && (
            <>
              <CheckCircle2 className="w-10 h-10 text-primary mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-foreground mb-2">Already verified</h1>
              <p className="text-sm text-muted-foreground mb-6">Your email is already verified.</p>
              <Link
                href="/dashboard"
                className="inline-block w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity text-center"
              >
                Go to Dashboard
              </Link>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-foreground mb-2">Verification failed</h1>
              <p className="text-sm text-muted-foreground mb-6">{message}</p>
              <div className="space-y-2">
                <Link
                  href="/dashboard"
                  className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity"
                >
                  <Mail className="w-4 h-4" />
                  Resend verification email
                </Link>
                <Link
                  href="/login"
                  className="block w-full py-2.5 border border-border text-muted-foreground text-sm rounded hover:text-foreground transition-colors text-center"
                >
                  Back to login
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
