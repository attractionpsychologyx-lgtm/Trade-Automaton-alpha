import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type StrategySettings } from "@/lib/admin-fetch";
import { Save, Webhook, X, Plus, Info } from "lucide-react";

export default function AdminStrategyPage() {
  const [settings, setSettings] = useState<StrategySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    strategyName: "",
    description: "",
    defaultQuantity: "1",
    isActive: true,
  });
  const [pairs, setPairs] = useState<string[]>([]);
  const [newPair, setNewPair] = useState("");

  useEffect(() => {
    adminApi.getStrategy()
      .then(data => {
        setSettings(data);
        setForm({
          strategyName: data.strategyName,
          description: data.description || "",
          defaultQuantity: data.defaultQuantity,
          isActive: data.isActive,
        });
        setPairs(data.tradingPairs);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const updated = await adminApi.updateStrategy({
        ...form,
        tradingPairs: pairs,
      });
      setSettings(updated);
      setSuccess("Strategy settings saved successfully.");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const addPair = () => {
    const p = newPair.trim().toUpperCase();
    if (p && !pairs.includes(p)) {
      setPairs(prev => [...prev, p]);
    }
    setNewPair("");
  };

  const removePair = (p: string) => setPairs(prev => prev.filter(x => x !== p));

  const webhookUrl = `${window.location.origin}/api/webhook/tradingview`;

  return (
    <AdminLayout>
      <div className="p-6 max-w-2xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">Strategy Settings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure how your TradingView strategy is described and managed
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {error && <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-3">{error}</div>}
            {success && <div className="bg-green-500/10 border border-green-500/20 text-green-400 text-sm rounded-lg p-3">{success}</div>}

            <div className="bg-card border border-border rounded-lg p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">Strategy Information</h2>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Strategy Name</label>
                <input
                  value={form.strategyName}
                  onChange={e => setForm(f => ({ ...f, strategyName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="My TradingView Strategy"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Description</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                  placeholder="Describe your strategy to users…"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Default Quantity per Signal</label>
                <input
                  value={form.defaultQuantity}
                  onChange={e => setForm(f => ({ ...f, defaultQuantity: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="1"
                />
                <p className="text-xs text-muted-foreground mt-1">Number of contracts or units per TradingView signal (can be overridden in webhook payload)</p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={form.isActive}
                  onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                  className="rounded border-input"
                />
                <label htmlFor="isActive" className="text-sm text-foreground">
                  Strategy is active — accept incoming webhook signals
                </label>
              </div>
            </div>

            <div className="bg-card border border-border rounded-lg p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">Allowed Trading Pairs</h2>
              <p className="text-xs text-muted-foreground">
                Informational list of pairs this strategy trades. The actual pair is determined by the TradingView signal.
              </p>

              <div className="flex flex-wrap gap-2">
                {pairs.map(p => (
                  <span key={p} className="flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary text-xs font-mono rounded">
                    {p}
                    <button type="button" onClick={() => removePair(p)} className="ml-0.5 hover:text-destructive">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={newPair}
                  onChange={e => setNewPair(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addPair())}
                  className="flex-1 px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                  placeholder="BTCUSDT"
                />
                <button
                  type="button"
                  onClick={addPair}
                  className="flex items-center gap-1 px-3 py-1.5 border border-border rounded text-sm hover:bg-muted transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="bg-card border border-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <Webhook className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">Webhook Endpoint</h2>
              </div>
              <div className="bg-background border border-input rounded px-3 py-2 mb-3">
                <code className="text-xs font-mono text-foreground">{webhookUrl}</code>
              </div>
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Webhook secret</strong> is set via the <code className="font-mono text-primary bg-primary/10 px-1 rounded">WEBHOOK_SECRET</code> or <code className="font-mono text-primary bg-primary/10 px-1 rounded">SESSION_SECRET</code> environment variable.
                  Set it in your environment settings to authenticate TradingView alerts.
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving…" : "Save Settings"}
            </button>
          </form>
        )}

        {settings && (
          <p className="text-xs text-muted-foreground mt-4">
            Last updated: {new Date(settings.updatedAt).toLocaleString()}
          </p>
        )}
      </div>
    </AdminLayout>
  );
}
