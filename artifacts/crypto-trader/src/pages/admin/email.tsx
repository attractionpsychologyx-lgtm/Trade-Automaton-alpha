import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type EmailSettings } from "@/lib/admin-fetch";
import {
  Mail, Eye, EyeOff, Save, CheckCircle2, XCircle, Loader2,
  SendHorizonal, ToggleLeft, ToggleRight, Info
} from "lucide-react";
import { cn } from "@/lib/utils";

const PRESET_PROVIDERS = [
  {
    label: "Resend (smtp.resend.com)",
    host: "smtp.resend.com", port: 465, secure: true, user: "resend",
    hint: "Use your Resend API key as the password.",
  },
  {
    label: "Gmail",
    host: "smtp.gmail.com", port: 587, secure: false, user: "",
    hint: "Use an App Password (not your main password). Enable 2FA first.",
  },
  {
    label: "SendGrid",
    host: "smtp.sendgrid.net", port: 587, secure: false, user: "apikey",
    hint: "Use your SendGrid API key as the password.",
  },
  {
    label: "Mailgun",
    host: "smtp.mailgun.org", port: 587, secure: false, user: "",
    hint: "Use postmaster@yourdomain as user, and your Mailgun SMTP password.",
  },
  {
    label: "Amazon SES",
    host: "email-smtp.ap-south-1.amazonaws.com", port: 465, secure: true, user: "",
    hint: "SMTP credentials from AWS SES console (not IAM key).",
  },
  {
    label: "Custom SMTP", host: "", port: 587, secure: false, user: "", hint: "",
  },
];

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground/60 mt-1">{hint}</p>}
    </div>
  );
}

export default function AdminEmailPage() {
  const [settings, setSettings] = useState<EmailSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [host, setHost] = useState("");
  const [port, setPort] = useState(465);
  const [secure, setSecure] = useState(true);
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [saveOk, setSaveOk] = useState(false);

  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    adminApi.getEmailSettings()
      .then(s => {
        setSettings(s);
        setHost(s.host);
        setPort(s.port);
        setSecure(s.secure);
        setUser(s.user);
        setPassword(s.password);
        setFromEmail(s.fromEmail);
        setFromName(s.fromName);
        setEnabled(s.enabled);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const applyPreset = (idx: number) => {
    const p = PRESET_PROVIDERS[idx];
    setHost(p.host);
    setPort(p.port);
    setSecure(p.secure);
    if (p.user) setUser(p.user);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg("");
    try {
      const updated = await adminApi.updateEmailSettings({
        host, port, secure, user, password, fromEmail, fromName, enabled,
      });
      setSettings(updated);
      setPassword(updated.password); // masked
      setSaveOk(true);
      setSaveMsg("Settings saved successfully!");
    } catch (e: unknown) {
      setSaveOk(false);
      setSaveMsg(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(""), 4000);
    }
  };

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);
    setTestResult(null);
    try {
      const res = await adminApi.testEmailSettings(testTo);
      setTestResult({ ok: res.success, msg: res.message });
    } catch (e: unknown) {
      setTestResult({ ok: false, msg: e instanceof Error ? e.message : "Test failed" });
    } finally {
      setTesting(false);
    }
  };

  const selectedPreset = PRESET_PROVIDERS.findIndex(p => p.host === host);
  const presetHint = selectedPreset >= 0 ? PRESET_PROVIDERS[selectedPreset].hint : "";

  return (
    <AdminLayout>
      <div className="p-6 max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Mail className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Email Settings</h1>
            <p className="text-sm text-muted-foreground">Configure SMTP for sending verification and notification emails</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2.5 bg-destructive/10 border border-destructive/20 rounded text-sm text-destructive">{error}</div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Enable toggle */}
            <div className={cn(
              "flex items-center justify-between p-4 rounded-lg border transition-colors",
              enabled ? "border-primary/30 bg-primary/5" : "border-border bg-card"
            )}>
              <div>
                <p className="text-sm font-medium text-foreground">SMTP Email Sending</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {enabled ? "Active — emails are being sent via SMTP" : "Disabled — no emails will be sent"}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const next = !enabled;
                  setEnabled(next);
                  await adminApi.updateEmailSettings({ enabled: next });
                }}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {enabled
                  ? <ToggleRight className="w-8 h-8 text-primary" />
                  : <ToggleLeft className="w-8 h-8" />
                }
              </button>
            </div>

            <form onSubmit={handleSave} className="bg-card border border-border rounded-lg p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground">SMTP Server</h2>

              {/* Provider presets */}
              <Field label="Quick preset">
                <select
                  value={selectedPreset >= 0 ? selectedPreset : ""}
                  onChange={e => applyPreset(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">— choose a provider to auto-fill —</option>
                  {PRESET_PROVIDERS.map((p, i) => (
                    <option key={i} value={i}>{p.label}</option>
                  ))}
                </select>
                {presetHint && (
                  <div className="flex items-start gap-1.5 mt-1.5">
                    <Info className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                    <p className="text-[11px] text-muted-foreground">{presetHint}</p>
                  </div>
                )}
              </Field>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <Field label="SMTP Host">
                    <input
                      type="text"
                      value={host}
                      onChange={e => setHost(e.target.value)}
                      placeholder="smtp.resend.com"
                      className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </Field>
                </div>
                <Field label="Port">
                  <input
                    type="number"
                    value={port}
                    onChange={e => setPort(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </Field>
              </div>

              <Field label="Encryption">
                <div className="flex gap-3">
                  {[{ label: "SSL/TLS (port 465)", val: true }, { label: "STARTTLS (port 587)", val: false }].map(opt => (
                    <label key={String(opt.val)} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={secure === opt.val}
                        onChange={() => setSecure(opt.val)}
                        className="accent-primary"
                      />
                      <span className="text-xs text-foreground">{opt.label}</span>
                    </label>
                  ))}
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Username">
                  <input
                    type="text"
                    value={user}
                    onChange={e => setUser(e.target.value)}
                    placeholder="resend"
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </Field>
                <Field label="Password / API Key">
                  <div className="relative">
                    <input
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Enter to update"
                      className="w-full px-3 py-2 pr-8 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(s => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPass ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                  </div>
                </Field>
              </div>

              <hr className="border-border" />
              <h2 className="text-sm font-semibold text-foreground">Sender Identity</h2>

              <div className="grid grid-cols-2 gap-3">
                <Field label="From Name">
                  <input
                    type="text"
                    value={fromName}
                    onChange={e => setFromName(e.target.value)}
                    placeholder="ALPHARAPID"
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </Field>
                <Field label="From Email">
                  <input
                    type="email"
                    value={fromEmail}
                    onChange={e => setFromEmail(e.target.value)}
                    placeholder="noreply@alpharapid.com"
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </Field>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {saving ? "Saving…" : "Save settings"}
                </button>
                {saveMsg && (
                  <span className={cn("flex items-center gap-1 text-sm", saveOk ? "text-green-400" : "text-destructive")}>
                    {saveOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {saveMsg}
                  </span>
                )}
              </div>
            </form>

            {/* Test email */}
            <div className="bg-card border border-border rounded-lg p-5">
              <h2 className="text-sm font-semibold text-foreground mb-1">Send test email</h2>
              <p className="text-xs text-muted-foreground mb-3">Verify your SMTP settings are working correctly.</p>
              <form onSubmit={handleTest} className="flex gap-2">
                <input
                  type="email"
                  value={testTo}
                  onChange={e => setTestTo(e.target.value)}
                  required
                  placeholder="your@email.com"
                  className="flex-1 px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <button
                  type="submit"
                  disabled={testing}
                  className="flex items-center gap-1.5 px-4 py-2 bg-muted text-foreground text-sm font-medium rounded hover:bg-muted/80 transition-colors disabled:opacity-50"
                >
                  {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <SendHorizonal className="w-3.5 h-3.5" />}
                  {testing ? "Sending…" : "Send test"}
                </button>
              </form>
              {testResult && (
                <div className={cn(
                  "mt-3 flex items-start gap-2 px-3 py-2.5 rounded border text-sm",
                  testResult.ok
                    ? "bg-green-500/5 border-green-500/20 text-green-400"
                    : "bg-destructive/5 border-destructive/20 text-destructive"
                )}>
                  {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                  {testResult.msg}
                </div>
              )}
            </div>

            {/* Resend quick-start */}
            <div className="p-4 bg-muted/30 border border-border rounded-lg text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">Quick setup with Resend (recommended)</p>
              <p>1. Go to <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">resend.com/api-keys</a> and create an API key</p>
              <p>2. Select <strong className="text-foreground">"Resend (smtp.resend.com)"</strong> preset above</p>
              <p>3. Paste your API key as the Password</p>
              <p>4. Set From Email to <strong className="text-foreground">noreply@alpharapid.com</strong> (your verified domain)</p>
              <p>5. Toggle SMTP on → Save → Send test email</p>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
