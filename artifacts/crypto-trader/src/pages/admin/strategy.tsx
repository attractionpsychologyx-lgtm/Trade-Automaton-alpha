import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type Strategy, type StrategyInput } from "@/lib/admin-fetch";
import { Plus, Pencil, Trash2, X, Copy, Check, ToggleLeft, ToggleRight, RefreshCw, Webhook, Users, BarChart2, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const emptyForm: StrategyInput = {
  name: "",
  slug: "",
  description: "",
  baseAsset: "",
  tradingPair: "",
  binanceSymbol: "",
  timeframe: "",
  defaultQuantity: "1",
  isActive: true,
};

const COMMON_BASE_ASSETS = [
  "BTC", "ETH", "SOL", "BNB", "XRP", "ADA", "DOGE", "AVAX", "LINK", "MATIC",
  "DOT", "TRX", "TON", "ATOM", "NEAR", "LTC", "BCH", "ARB", "OP", "SUI",
] as const;

/**
 * Past-performance override fields. Each is a free-text input — empty string
 * means "clear the override" and is sent as `null`. Numeric strings are sent
 * as-is for the backend to parse / store. Order = display order in the modal.
 */
const OVERRIDE_FIELDS = [
  { key: "overrideTotalTrades", label: "Total trades", placeholder: "e.g. 1248", isInt: true },
  { key: "overrideClosedTrades", label: "Closed trades", placeholder: "e.g. 1205", isInt: true },
  { key: "overrideWinningTrades", label: "Winning trades", placeholder: "e.g. 824", isInt: true },
  { key: "overrideLosingTrades", label: "Losing trades", placeholder: "e.g. 381", isInt: true },
  { key: "overrideWinRate", label: "Win rate (%)", placeholder: "e.g. 68.4", isInt: false },
  { key: "overrideTotalPnl", label: "Total PnL", placeholder: "e.g. 14250.75", isInt: false },
  { key: "overrideAveragePnl", label: "Avg PnL / trade", placeholder: "e.g. 11.83", isInt: false },
  { key: "overrideBestTradePnl", label: "Best trade", placeholder: "e.g. 980.50", isInt: false },
  { key: "overrideWorstTradePnl", label: "Worst trade", placeholder: "e.g. -420.10", isInt: false },
  { key: "overrideMaxDrawdown", label: "Max drawdown ($)", placeholder: "e.g. 1250.00", isInt: false },
  { key: "overrideMaxDrawdownPercent", label: "Max drawdown (%)", placeholder: "e.g. 8.7", isInt: false },
] as const;

type OverrideKey = typeof OVERRIDE_FIELDS[number]["key"];

function copyToClipboard(text: string, onCopied: () => void) {
  navigator.clipboard.writeText(text).then(onCopied).catch(() => {});
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => copyToClipboard(text, () => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
      className="ml-1 p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
      title="Copy"
    >
      {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

function StrategyModal({
  strategy,
  onSave,
  onClose,
}: {
  strategy: Strategy | null;
  onSave: (data: StrategyInput) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<StrategyInput>(
    strategy
      ? {
          name: strategy.name,
          slug: strategy.slug,
          description: strategy.description || "",
          baseAsset: strategy.baseAsset || "",
          tradingPair: strategy.tradingPair || "",
          binanceSymbol: strategy.binanceSymbol || "",
          timeframe: strategy.timeframe || "",
          defaultQuantity: strategy.defaultQuantity,
          isActive: strategy.isActive,
        }
      : emptyForm
  );
  // Per-exchange override section is collapsed by default (auto-derive is the
  // happy path). Auto-open when editing a strategy that already has overrides.
  const [showOverrideSymbols, setShowOverrideSymbols] = useState(
    Boolean(strategy?.tradingPair || strategy?.binanceSymbol),
  );
  const baseAssetUpper = (form.baseAsset || "").trim().toUpperCase();
  const derivedDelta = baseAssetUpper ? `${baseAssetUpper}USD` : "";
  const derivedBinance = baseAssetUpper ? `${baseAssetUpper}USDT` : "";
  const isCustomBase = baseAssetUpper !== "" && !(COMMON_BASE_ASSETS as readonly string[]).includes(baseAssetUpper);
  // Override fields are kept as plain strings in the form (so we can detect
  // "blank vs zero" cleanly); they are converted to null/number on submit.
  const [overrides, setOverrides] = useState<Record<OverrideKey, string>>(() => {
    const init = {} as Record<OverrideKey, string>;
    for (const f of OVERRIDE_FIELDS) {
      const raw = strategy ? (strategy as unknown as Record<string, unknown>)[f.key] : null;
      init[f.key] = raw == null ? "" : String(raw);
    }
    return init;
  });
  const [showOverrides, setShowOverrides] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload: StrategyInput = {
        ...form,
        slug: form.slug || form.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""),
      };
      // Always send the override fields so blanking an input clears the
      // server-side override (admin "remove the bait number" flow).
      for (const f of OVERRIDE_FIELDS) {
        const raw = overrides[f.key].trim();
        if (raw === "") {
          (payload as Record<string, unknown>)[f.key] = null;
        } else {
          const n = Number(raw);
          if (!Number.isFinite(n)) {
            throw new Error(`"${f.label}" must be a number`);
          }
          (payload as Record<string, unknown>)[f.key] = f.isInt ? Math.trunc(n) : raw;
        }
      }
      await onSave(payload);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-xl w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">
            {strategy ? `Edit "${strategy.name}"` : "Create Strategy"}
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Strategy Name *</label>
              <input
                required
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="ETH 15min"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Slug (URL)</label>
              <input
                value={form.slug}
                onChange={e => setForm(f => ({ ...f, slug: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                placeholder="eth-15min"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={2}
              className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              placeholder="Short description of this strategy"
            />
          </div>

          {/* Base asset — single source of truth for which coin this strategy trades.
              The dispatcher auto-derives the per-exchange symbol (BTC → BTCUSD on
              Delta, BTCUSDT on Binance) so adding a new exchange later doesn't
              require any per-strategy reconfiguration. */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Base Asset *</label>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <select
                value={isCustomBase ? "__custom__" : baseAssetUpper}
                onChange={e => {
                  const v = e.target.value;
                  if (v === "__custom__") {
                    setForm(f => ({ ...f, baseAsset: "" }));
                  } else {
                    setForm(f => ({ ...f, baseAsset: v }));
                  }
                }}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
              >
                <option value="">— select coin —</option>
                {COMMON_BASE_ASSETS.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__custom__">Custom…</option>
              </select>
              {(isCustomBase || (!baseAssetUpper && form.baseAsset !== undefined)) && (
                <input
                  value={form.baseAsset || ""}
                  onChange={e => setForm(f => ({ ...f, baseAsset: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))}
                  className="w-32 px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                  placeholder="e.g. PEPE"
                  maxLength={12}
                />
              )}
            </div>
            {baseAssetUpper ? (
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Auto-derived: <span className="font-mono text-primary">{derivedDelta}</span> on Delta, <span className="font-mono text-primary">{derivedBinance}</span> on Binance.
                {' '}When you add new exchanges later, this strategy will trade on them automatically.
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Pick the coin this strategy trades. The right symbol per exchange is filled in for you.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Chart Timeframe <span className="text-muted-foreground/60 font-normal">(label only)</span>
              </label>
              <input
                value={form.timeframe}
                onChange={e => setForm(f => ({ ...f, timeframe: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="15m"
              />
              <p className="mt-1 text-[10px] text-muted-foreground/80 leading-snug">
                Just a label shown to subscribers (e.g. "ETHUSD · 15m"). The real timing comes from your TradingView alert — this field never affects trade execution.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Default Qty</label>
              <input
                value={form.defaultQuantity}
                onChange={e => setForm(f => ({ ...f, defaultQuantity: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="1"
              />
            </div>
          </div>

          {/* Per-exchange overrides — only needed for non-standard symbols. */}
          <div className="border border-border rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOverrideSymbols(v => !v)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-left"
            >
              <div>
                <p className="text-sm font-medium text-foreground">Per-exchange symbol overrides</p>
                <p className="text-[11px] text-muted-foreground">
                  Optional. Use only when the auto-derived symbol is wrong (inverse perps, non-USDT quote, etc.).
                </p>
              </div>
              <span className="text-xs text-muted-foreground">{showOverrideSymbols ? "Hide" : "Edit"}</span>
            </button>
            {showOverrideSymbols && (
              <div className="p-4 grid grid-cols-2 gap-3 bg-background">
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Delta override</label>
                  <input
                    value={form.tradingPair}
                    onChange={e => setForm(f => ({ ...f, tradingPair: e.target.value.toUpperCase() }))}
                    className="w-full px-2.5 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    placeholder={derivedDelta || "ETHUSD"}
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {form.tradingPair ? "Will be sent as-is to Delta." : `Empty → uses ${derivedDelta || "auto-derived"}.`}
                  </p>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Binance override</label>
                  <input
                    value={form.binanceSymbol}
                    onChange={e => setForm(f => ({ ...f, binanceSymbol: e.target.value.toUpperCase() }))}
                    className="w-full px-2.5 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    placeholder={derivedBinance || "ETHUSDT"}
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {form.binanceSymbol ? "Will be sent as-is to Binance." : `Empty → uses ${derivedBinance || "auto-derived"}.`}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={form.isActive}
              onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
              className="rounded border-input"
            />
            <label htmlFor="isActive" className="text-sm text-foreground">Active — accept incoming signals</label>
          </div>

          {/* Past-performance overrides --------------------------------- */}
          <div className="border border-border rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOverrides(v => !v)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-left"
            >
              <div>
                <p className="text-sm font-medium text-foreground">Past performance overrides</p>
                <p className="text-[11px] text-muted-foreground">
                  Optional. When set, these values replace the live computed metrics shown to subscribers.
                </p>
              </div>
              <span className="text-xs text-muted-foreground">{showOverrides ? "Hide" : "Edit"}</span>
            </button>
            {showOverrides && (
              <div className="p-4 grid grid-cols-2 gap-3 bg-background">
                {OVERRIDE_FIELDS.map(f => (
                  <div key={f.key}>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">{f.label}</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={overrides[f.key]}
                      onChange={e => setOverrides(o => ({ ...o, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full px-2.5 py-1.5 text-sm bg-background border border-input rounded focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    />
                  </div>
                ))}
                <p className="col-span-2 text-[11px] text-muted-foreground border-t border-border pt-2 mt-1">
                  Leave any field blank to clear that override and fall back to the value computed from real trades.
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 text-sm border border-border rounded hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saving ? "Saving…" : strategy ? "Save Changes" : "Create Strategy"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminStrategiesPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<{ open: boolean; strategy: Strategy | null }>({ open: false, strategy: null });
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  useEffect(() => {
    adminApi.getStrategies()
      .then(setStrategies)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (data: StrategyInput) => {
    if (modal.strategy) {
      const updated = await adminApi.updateStrategy2(modal.strategy.id, data);
      setStrategies(prev => prev.map(s => s.id === modal.strategy!.id ? updated : s));
    } else {
      const created = await adminApi.createStrategy(data);
      setStrategies(prev => [...prev, created]);
    }
  };

  const handleDelete = async (id: number) => {
    setActionLoading(id);
    try {
      await adminApi.deleteStrategy(id);
      setStrategies(prev => prev.filter(s => s.id !== id));
      setDeleteConfirm(null);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setActionLoading(null);
    }
  };

  const toggleActive = async (strategy: Strategy) => {
    setActionLoading(strategy.id);
    try {
      const updated = await adminApi.updateStrategy2(strategy.id, { isActive: !strategy.isActive });
      setStrategies(prev => prev.map(s => s.id === strategy.id ? updated : s));
    } finally {
      setActionLoading(null);
    }
  };

  const handleRegenerateSecret = async (strategy: Strategy) => {
    if (!confirm(`Regenerate webhook secret for "${strategy.name}"? The old secret will stop working immediately.`)) return;
    setActionLoading(strategy.id);
    try {
      const updated = await adminApi.regenerateSecret(strategy.id);
      setStrategies(prev => prev.map(s => s.id === strategy.id ? updated : s));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Strategies</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Each strategy has its own webhook URL and secret for TradingView alerts
            </p>
          </div>
          <button
            onClick={() => setModal({ open: true, strategy: null })}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Strategy
          </button>
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg p-4 mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : strategies.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-xl py-16 text-center">
            <Webhook className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground mb-3">No strategies yet</p>
            <button
              onClick={() => setModal({ open: true, strategy: null })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Create your first strategy
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {strategies.map(strategy => {
              const webhookUrl = `${origin}/api/webhook/tradingview/${strategy.slug}`;
              return (
                <div
                  key={strategy.id}
                  className={cn(
                    "bg-card border rounded-lg p-4",
                    strategy.isActive ? "border-border" : "border-border opacity-60"
                  )}
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={cn(
                        "w-2 h-2 rounded-full mt-1.5 shrink-0",
                        strategy.isActive ? "bg-green-400" : "bg-muted-foreground"
                      )} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-foreground text-sm">{strategy.name}</h3>
                          <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                            {strategy.slug}
                          </span>
                          {strategy.tradingPair && (
                            <span className="text-[10px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                              {strategy.tradingPair}
                            </span>
                          )}
                          {strategy.timeframe && (
                            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                              {strategy.timeframe}
                            </span>
                          )}
                        </div>
                        {strategy.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{strategy.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => toggleActive(strategy)}
                        disabled={actionLoading === strategy.id}
                        className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-40"
                        title={strategy.isActive ? "Deactivate" : "Activate"}
                      >
                        {strategy.isActive
                          ? <ToggleRight className="w-4 h-4 text-primary" />
                          : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                      </button>
                      <button
                        onClick={() => setModal({ open: true, strategy })}
                        className="p-1.5 rounded hover:bg-muted transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4 text-muted-foreground" />
                      </button>
                      {deleteConfirm === strategy.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDelete(strategy.id)}
                            disabled={actionLoading === strategy.id}
                            className="px-2 py-1 text-[11px] bg-destructive text-white rounded font-medium"
                          >
                            Confirm
                          </button>
                          <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1 text-[11px] border border-border rounded">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(strategy.id)}
                          className="p-1.5 rounded hover:bg-muted transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive transition-colors" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 border-t border-border pt-3 mb-3">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-medium text-foreground">{strategy.subscriberCount ?? 0}</span>
                      <span>subscriber{(strategy.subscriberCount ?? 0) !== 1 ? "s" : ""}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <BarChart2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-medium text-foreground">{strategy.totalTrades ?? 0}</span>
                      <span>trade{(strategy.totalTrades ?? 0) !== 1 ? "s" : ""}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                      {(strategy.successRate ?? null) !== null ? (
                        <span className={cn(
                          "font-medium",
                          strategy.successRate! >= 70 ? "text-green-400" : strategy.successRate! >= 40 ? "text-yellow-400" : "text-red-400"
                        )}>{strategy.successRate}%</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                      <span>success rate</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Webhook URL</span>
                      </div>
                      <div className="flex items-center gap-1 bg-background border border-input rounded px-2.5 py-1.5">
                        <code className="text-xs font-mono text-foreground flex-1 truncate">{webhookUrl}</code>
                        <CopyButton text={webhookUrl} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Webhook Secret</span>
                        <button
                          onClick={() => handleRegenerateSecret(strategy)}
                          disabled={actionLoading === strategy.id}
                          className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                          title="Regenerate secret"
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          Regenerate
                        </button>
                      </div>
                      <div className="flex items-center gap-1 bg-background border border-input rounded px-2.5 py-1.5">
                        <code className="text-xs font-mono text-muted-foreground flex-1 truncate">{strategy.webhookSecret}</code>
                        <CopyButton text={strategy.webhookSecret} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">TradingView Alert Message</span>
                        <CopyButton text={JSON.stringify({
                          secret: strategy.webhookSecret,
                          action: "{{strategy.order.action}}",
                          symbol: "{{ticker}}",
                          quantity: parseFloat(strategy.defaultQuantity) || 1,
                          price: "{{close}}",
                          position_size: "{{strategy.market_position_size}}",
                        }, null, 2)} />
                      </div>
                      <div className="bg-background border border-input rounded px-2.5 py-2">
                        <pre className="text-[11px] font-mono text-foreground leading-relaxed whitespace-pre">{`{
  "secret": "${strategy.webhookSecret}",
  "action": "{{strategy.order.action}}",
  "symbol": "{{ticker}}",
  "quantity": ${parseFloat(strategy.defaultQuantity) || 1},
  "price": "{{close}}",
  "position_size": "{{strategy.market_position_size}}"
}`}</pre>
                        <p className="text-[10px] text-muted-foreground mt-1.5 border-t border-border pt-1.5">
                          <code className="bg-muted px-0.5 rounded">{"{{strategy.order.action}}"}</code> gives the side (<code className="bg-muted px-0.5 rounded">buy</code>/<code className="bg-muted px-0.5 rounded">sell</code>); <code className="bg-muted px-0.5 rounded">{"{{strategy.market_position_size}}"}</code> is the position <strong className="text-foreground">after</strong> this order — <code className="bg-muted px-0.5 rounded">0</code> means the order is an <strong className="text-foreground">exit</strong>, anything non-zero is an <strong className="text-foreground">entry</strong>. This is what tells the bot to flag the strategy as in-trade vs flat and to send <code className="bg-muted px-0.5 rounded">reduce_only</code> on closes. Orders are <strong className="text-foreground">always executed at market</strong>; the <code className="bg-muted px-0.5 rounded">price</code> field is recorded for performance tracking only.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-4 text-[11px] text-muted-foreground">
                    <span>Default qty: <span className="font-mono text-foreground">{strategy.defaultQuantity}</span></span>
                    <span>Created: {new Date(strategy.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modal.open && (
        <StrategyModal
          strategy={modal.strategy}
          onSave={handleSave}
          onClose={() => setModal({ open: false, strategy: null })}
        />
      )}
    </AdminLayout>
  );
}
