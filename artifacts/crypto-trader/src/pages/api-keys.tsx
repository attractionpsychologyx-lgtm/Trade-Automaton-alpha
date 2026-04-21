import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Key, Shield, Trash2, CheckCircle2, XCircle, ExternalLink, Copy, Check, Info, RefreshCw, Plus, Pause, Play, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ServerIPs { ipv4?: string; ipv6?: string; }

interface ApiKeyDto {
  id: number;
  label: string | null;
  exchange: string;
  maskedApiKey: string;
  tradeQuantity: string | null;
  isPaused?: boolean;
  maxDailyLoss?: string | null;
  createdAt: string;
}

function quantityHint(exchange: string): string {
  return exchange === "binance_futures"
    ? "Base asset units (e.g. 0.01 BTC, 0.5 ETH)"
    : "Number of contracts (e.g. 1, 5, 10)";
}

function quantityPlaceholder(exchange: string): string {
  return exchange === "binance_futures" ? "0.01" : "1";
}

/**
 * Per-exchange contract-size cheat sheet. Each exchange uses a different unit
 * convention for "1 unit of quantity" — Delta uses fixed-size contracts (so
 * "1" doesn't mean 1 coin), Binance uses the base asset directly. This data
 * is shown to the user verbatim when they connect an account so they know
 * exactly how many "units" map to the coin amount they actually want to trade.
 *
 * Sources:
 *   Delta Exchange contract sizes (perpetuals):
 *     https://www.delta.exchange/contracts
 *   Binance USD-M Futures filters (LOT_SIZE / MIN_NOTIONAL):
 *     https://www.binance.com/en/support/faq/quantitative-rules-for-position-limit-of-binance-futures-9b2918e2c4d24a6f9e5c7a6c8b2c3d4e
 *
 * Update this table when contract specs change on either exchange.
 */
type SizingRow = { coin: string; unitMeans: string; toGetOneCoin: string };
const SIZING_BY_EXCHANGE: Record<"delta_exchange" | "binance_futures", {
  unitName: string;
  summary: string;
  rows: SizingRow[];
  minOrder: string;
  notes: string[];
}> = {
  delta_exchange: {
    unitName: "contracts",
    summary: "On Delta the quantity is the number of CONTRACTS, not the coin amount. Each contract has a fixed coin size — see the table below.",
    rows: [
      { coin: "BTC",  unitMeans: "1 contract = 0.001 BTC",  toGetOneCoin: "1000 contracts = 1 BTC" },
      { coin: "ETH",  unitMeans: "1 contract = 0.01 ETH",   toGetOneCoin: "100 contracts = 1 ETH" },
      { coin: "SOL",  unitMeans: "1 contract = 1 SOL",      toGetOneCoin: "1 contract = 1 SOL" },
      { coin: "BNB",  unitMeans: "1 contract = 0.1 BNB",    toGetOneCoin: "10 contracts = 1 BNB" },
      { coin: "XRP",  unitMeans: "1 contract = 10 XRP",     toGetOneCoin: "1 contract = 10 XRP" },
      { coin: "DOGE", unitMeans: "1 contract = 100 DOGE",   toGetOneCoin: "1 contract = 100 DOGE" },
    ],
    minOrder: "1 contract (whole numbers only — no fractions)",
    notes: [
      "Quantities must be whole numbers (1, 2, 50, 1000…).",
      "Sizes above are for USD-quoted perpetuals — verify on delta.exchange/contracts before trading less common pairs.",
    ],
  },
  binance_futures: {
    unitName: "coin units",
    summary: "On Binance USD-M Futures the quantity is the actual coin amount (e.g. 0.01 means 0.01 BTC). Each symbol has a minimum step size and a minimum notional value.",
    rows: [
      { coin: "BTCUSDT",  unitMeans: "Step 0.001 BTC",  toGetOneCoin: "Min notional ≈ $100 (0.001 BTC)" },
      { coin: "ETHUSDT",  unitMeans: "Step 0.001 ETH",  toGetOneCoin: "Min notional ≈ $20 (≈0.005 ETH)" },
      { coin: "SOLUSDT",  unitMeans: "Step 1 SOL",      toGetOneCoin: "Min order = 1 SOL" },
      { coin: "BNBUSDT",  unitMeans: "Step 0.01 BNB",   toGetOneCoin: "Min notional ≈ $5" },
      { coin: "XRPUSDT",  unitMeans: "Step 0.1 XRP",    toGetOneCoin: "Min notional ≈ $5" },
      { coin: "DOGEUSDT", unitMeans: "Step 1 DOGE",     toGetOneCoin: "Min notional ≈ $5" },
    ],
    minOrder: "Varies per symbol — Binance rejects orders below the LOT_SIZE step or MIN_NOTIONAL value (≈ $5–$100).",
    notes: [
      "Quantity is rounded DOWN to the symbol's step size before sending — set a clean value like 0.01, 0.05, 0.1.",
      "If your order is rejected with code -1111 or -1013, your quantity is below the symbol's minimum.",
    ],
  },
};

function SizingGuide({ exchange }: { exchange: "delta_exchange" | "binance_futures" }) {
  const guide = SIZING_BY_EXCHANGE[exchange];
  return (
    <div className="bg-primary/5 border border-primary/20 rounded-lg p-3.5 text-xs">
      <div className="flex items-center gap-2 mb-2">
        <Info className="w-3.5 h-3.5 text-primary shrink-0" />
        <p className="font-semibold text-foreground">
          How quantity works on {exchange === "binance_futures" ? "Binance USD-M Futures" : "Delta Exchange"}
        </p>
      </div>
      <p className="text-muted-foreground mb-3 leading-relaxed">{guide.summary}</p>

      <div className="rounded border border-border overflow-hidden bg-background/50 mb-3">
        <table className="w-full text-[11px]">
          <thead className="bg-muted/40">
            <tr className="text-left text-muted-foreground">
              <th className="px-2.5 py-1.5 font-medium">Coin</th>
              <th className="px-2.5 py-1.5 font-medium">1 unit means</th>
              <th className="px-2.5 py-1.5 font-medium">Reference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {guide.rows.map((row) => (
              <tr key={row.coin}>
                <td className="px-2.5 py-1.5 font-mono font-semibold text-foreground">{row.coin}</td>
                <td className="px-2.5 py-1.5 font-mono text-foreground">{row.unitMeans}</td>
                <td className="px-2.5 py-1.5 text-muted-foreground">{row.toGetOneCoin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-muted-foreground mb-1.5">
        <span className="font-medium text-foreground">Minimum order:</span> {guide.minOrder}
      </p>
      <ul className="text-[11px] text-muted-foreground space-y-0.5 list-disc pl-4">
        {guide.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

interface ListResponse {
  keys: ApiKeyDto[];
  limit: number;
  used: number;
  canAddMore: boolean;
}

interface VerifyResult {
  valid: boolean;
  message: string;
  balance?: string | null;
}

const LIST_KEY = ["api-keys-list"];

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: "include",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { message?: string; error?: string }).message
      || (data as { error?: string }).error
      || `Request failed (${res.status})`);
  }
  return data as T;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border border-primary/30 text-primary hover:bg-primary/10 transition-colors font-mono"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

/**
 * Inline collapsible setup checklist shown right inside the connect form.
 * Each exchange has its own ordered checklist + a "common gotchas" footer.
 * Designed for users who don't want to leave the form to read the full
 * /how-to-connect-* page but still need a clear sequence of actions.
 */
type ConnectStep = { title: string; detail: string };
const CONNECT_STEPS: Record<"delta_exchange" | "binance_futures", {
  steps: ConnectStep[];
  permissions: string[];
  gotchas: string[];
}> = {
  binance_futures: {
    steps: [
      { title: "Activate Binance Futures (one-time)", detail: "On binance.com go to Derivatives → USD-M Futures and accept the Futures terms. Without this, the API key will return 'Account not enabled for futures'." },
      { title: "Open API Management", detail: "Profile icon → API Management → Create API → System generated. Label it 'ALPHARAPID Bot'." },
      { title: "Restrict to our server IPs", detail: "Choose 'Restrict access to trusted IPs only (Recommended)'. Paste BOTH the IPv4 and IPv6 from the panel below — comma-separated." },
      { title: "Set permissions (very important)", detail: "Tick ONLY: Enable Reading + Enable Futures. Leave Spot & Margin OFF, and NEVER tick Withdrawals." },
      { title: "Copy and paste here", detail: "Binance shows the Secret Key only once. Copy both keys, paste them below, then click Save → Verify." },
    ],
    permissions: [
      "✓ Enable Reading",
      "✓ Enable Futures",
      "✗ Enable Spot & Margin Trading (leave OFF)",
      "✗ Enable Withdrawals (NEVER turn this on)",
    ],
    gotchas: [
      "If verify shows 'Invalid API-key, IP, or permissions' (-2015), the IP whitelist is wrong or the Futures permission is unchecked.",
      "If trades fail with -2019 'Margin is insufficient', your USD-M Futures wallet has no USDT — transfer funds from Spot first.",
      "Quantities are denominated in the base asset (e.g. 0.01 BTC) — see the 'How quantity works' table further down.",
    ],
  },
  delta_exchange: {
    steps: [
      { title: "Open Delta Exchange API page", detail: "Log in to delta.exchange → Account Settings → API Keys → Create API Key." },
      { title: "Restrict to our server IPs", detail: "In the 'Whitelisted IPs' field add BOTH the IPv4 and IPv6 from the panel below." },
      { title: "Set permissions", detail: "Enable 'Trading' permission. Leave 'Withdrawal' DISABLED." },
      { title: "Copy and paste here", detail: "Copy your API Key + Secret immediately (Delta hides the secret after this screen). Paste them below, then click Save → Verify." },
    ],
    permissions: [
      "✓ Trading",
      "✗ Withdrawal (NEVER turn this on)",
    ],
    gotchas: [
      "Quantities on Delta are in CONTRACTS, not coin amounts. 1 ETH ≈ 100 contracts, 1 BTC ≈ 1000 contracts. See the 'How quantity works' table further down.",
      "Make sure your Delta sub-account has USDT margin available, not just USD spot.",
      "Quantities must be whole numbers — fractional contract sizes are rejected.",
    ],
  },
};

function ConnectInstructions({ exchange }: { exchange: "delta_exchange" | "binance_futures" }) {
  const [open, setOpen] = useState(true);
  const guide = CONNECT_STEPS[exchange];
  const exchangeName = exchange === "binance_futures" ? "Binance USD-M Futures" : "Delta Exchange";
  return (
    <div className="border border-border rounded-lg overflow-hidden bg-background">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-muted/40 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-primary shrink-0" />
          <div>
            <p className="text-xs font-semibold text-foreground">How to connect {exchangeName}</p>
            <p className="text-[11px] text-muted-foreground">{guide.steps.length}-step setup checklist · permissions · common errors</p>
          </div>
        </div>
        <span className="text-[11px] text-muted-foreground">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="px-4 py-3.5 border-t border-border space-y-4 text-xs">
          <ol className="space-y-2.5">
            {guide.steps.map((s, i) => (
              <li key={s.title} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">{i + 1}</span>
                <div>
                  <p className="font-medium text-foreground">{s.title}</p>
                  <p className="text-muted-foreground leading-relaxed mt-0.5">{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="border border-border rounded p-3 bg-muted/20">
            <p className="text-[11px] font-semibold text-foreground mb-1.5">Required permissions</p>
            <ul className="space-y-0.5 text-muted-foreground font-mono">
              {guide.permissions.map((p) => (
                <li key={p} className={p.startsWith("✗") ? "text-red-400/90" : "text-green-400/90"}>{p}</li>
              ))}
            </ul>
          </div>

          <div className="border border-yellow-500/20 bg-yellow-500/5 rounded p-3">
            <p className="text-[11px] font-semibold text-yellow-300 mb-1.5">Common errors &amp; gotchas</p>
            <ul className="space-y-1 text-muted-foreground list-disc pl-4">
              {guide.gotchas.map((g) => (<li key={g}>{g}</li>))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Per-account safety controls: kill-switch (pause) + max daily loss.
 * Both are wired to PATCH endpoints that the webhook gate respects on
 * every incoming TradingView signal.
 */
function RiskControls({ apiKey, onChanged }: { apiKey: ApiKeyDto; onChanged: () => void }) {
  const isPaused = !!apiKey.isPaused;
  const [lossDraft, setLossDraft] = useState<string>(apiKey.maxDailyLoss ?? "");
  const [savedFlash, setSavedFlash] = useState<"" | "pause" | "loss">("");
  const [err, setErr] = useState("");

  const pause = useMutation({
    mutationFn: (next: boolean) =>
      apiFetch<{ key: ApiKeyDto }>(`/api-keys/${apiKey.id}/pause`, {
        method: "PATCH",
        body: JSON.stringify({ isPaused: next }),
      }),
    onSuccess: () => { setSavedFlash("pause"); setTimeout(() => setSavedFlash(""), 1500); onChanged(); },
    onError: (e: Error) => setErr(e.message),
  });

  const saveLoss = useMutation({
    mutationFn: (raw: string) => {
      const trimmed = raw.trim();
      const n = trimmed === "" ? null : Number(trimmed);
      if (n !== null && (!Number.isFinite(n) || n <= 0)) throw new Error("Enter a positive number, or leave blank to clear.");
      return apiFetch<{ key: ApiKeyDto }>(`/api-keys/${apiKey.id}/risk-limits`, {
        method: "PATCH",
        body: JSON.stringify({ maxDailyLoss: n }),
      });
    },
    onSuccess: (data) => {
      setLossDraft(data.key.maxDailyLoss ?? "");
      setErr(""); setSavedFlash("loss"); setTimeout(() => setSavedFlash(""), 1500);
      onChanged();
    },
    onError: (e: Error) => setErr(e.message),
  });

  const lossDirty = (apiKey.maxDailyLoss ?? "") !== lossDraft.trim();

  return (
    <div className="mt-3 pt-3 border-t border-border space-y-3">
      {/* Kill switch */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Account status</p>
          <p className={cn("text-xs mt-0.5", isPaused ? "text-amber-400" : "text-green-400")}>
            {isPaused
              ? "Paused — incoming signals are skipped on this account"
              : "Active — signals execute automatically"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setErr(""); pause.mutate(!isPaused); }}
          disabled={pause.isPending}
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded border transition-colors disabled:opacity-50",
            isPaused
              ? "bg-green-500/10 text-green-400 border-green-500/30 hover:bg-green-500/15"
              : "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/15",
          )}
          title={isPaused ? "Resume trading" : "Pause this account"}
        >
          {isPaused ? <><Play className="w-3 h-3" /> Resume</> : <><Pause className="w-3 h-3" /> Pause</>}
        </button>
      </div>

      {/* Max daily loss */}
      <div>
        <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> Max daily loss
        </label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            step="any"
            value={lossDraft}
            onChange={(e) => { setLossDraft(e.target.value); setErr(""); }}
            placeholder="No limit"
            className="flex-1 px-3 py-1.5 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono"
          />
          <button
            type="button"
            onClick={() => saveLoss.mutate(lossDraft)}
            disabled={!lossDirty || saveLoss.isPending}
            className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {saveLoss.isPending ? "Saving…" : "Save"}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          When today's realised P&amp;L on this account drops by this amount, new signals are auto-skipped until tomorrow (UTC).
        </p>
        {err && <p className="text-[11px] text-destructive mt-1">{err}</p>}
        {savedFlash && <p className="text-[11px] text-green-400 mt-1">Saved.</p>}
      </div>
    </div>
  );
}

function AccountCard({ apiKey, onChanged }: { apiKey: ApiKeyDto; onChanged: () => void }) {
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  // Local draft for the per-account quantity input. Initialised from props
  // and reset to the latest server value after every successful save so we
  // never display stale text after a refetch.
  const [qtyDraft, setQtyDraft] = useState<string>(apiKey.tradeQuantity ?? "");
  const [qtySaved, setQtySaved] = useState(false);
  const [qtyError, setQtyError] = useState("");
  const [showSizingGuide, setShowSizingGuide] = useState(false);

  const verify = useMutation({
    mutationFn: () => apiFetch<VerifyResult>(`/api-keys/${apiKey.id}/verify`, { method: "POST" }),
    onSuccess: (data) => setVerifyResult(data),
    onError: () => setVerifyResult({ valid: false, message: "Verification request failed" }),
  });
  const del = useMutation({
    mutationFn: () => apiFetch(`/api-keys/${apiKey.id}`, { method: "DELETE" }),
    onSuccess: onChanged,
  });
  const updateQty = useMutation({
    mutationFn: (tradeQuantity: string | null) =>
      apiFetch<{ key: ApiKeyDto }>(`/api-keys/${apiKey.id}`, {
        method: "PATCH",
        body: JSON.stringify({ tradeQuantity }),
      }),
    onSuccess: (data) => {
      setQtyDraft(data.key.tradeQuantity ?? "");
      setQtyError("");
      setQtySaved(true);
      setTimeout(() => setQtySaved(false), 2000);
      onChanged();
    },
    onError: (err: Error) => setQtyError(err.message),
  });

  const trimmed = qtyDraft.trim();
  const parsed = trimmed === "" ? null : Number(trimmed);
  const qtyInvalid = trimmed !== "" && (!Number.isFinite(parsed) || (parsed as number) <= 0);
  const qtyDirty = (apiKey.tradeQuantity ?? "") !== trimmed;

  const handleQtySave = () => {
    if (qtyInvalid) return;
    setQtyError("");
    updateQty.mutate(trimmed === "" ? null : (parsed as number).toString());
  };

  const stepFor = (exchange: string) => (exchange === "binance_futures" ? 0.001 : 1);
  const adjust = (delta: number) => {
    const cur = Number(trimmed) || 0;
    const next = Math.max(0, cur + delta);
    // Clean up float drift to at most 8 dp for binance, integer for delta.
    const cleaned = apiKey.exchange === "binance_futures" ? Number(next.toFixed(8)).toString() : Math.round(next).toString();
    setQtyDraft(cleaned);
  };

  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 bg-green-500/10 rounded flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-green-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {apiKey.label || `Account #${apiKey.id}`}
            </p>
            <p className="text-xs text-muted-foreground font-mono">{apiKey.maskedApiKey}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`/accounts/${apiKey.id}/performance`}
            className="text-xs px-3 py-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 rounded transition-colors"
          >
            Performance
          </a>
          <button
            onClick={() => verify.mutate()}
            disabled={verify.isPending}
            className="text-xs px-3 py-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 rounded transition-colors disabled:opacity-50"
          >
            {verify.isPending ? "Verifying…" : "Test"}
          </button>
          <button
            onClick={() => {
              if (confirm(`Delete "${apiKey.label || `account #${apiKey.id}`}"? Trades will stop on this account.`)) {
                del.mutate();
              }
            }}
            disabled={del.isPending}
            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded disabled:opacity-50"
            title="Remove account"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Per-account trade quantity — different funds per account, different units per exchange */}
      <div className="mt-3 pt-3 border-t border-border">
        <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
          Quantity per signal
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => adjust(-stepFor(apiKey.exchange))}
            className="w-8 h-8 flex items-center justify-center border border-border rounded text-foreground hover:bg-muted transition-colors"
            aria-label="Decrease quantity"
          >
            −
          </button>
          <input
            type="number"
            min="0"
            step={stepFor(apiKey.exchange)}
            value={qtyDraft}
            onChange={(e) => { setQtyDraft(e.target.value); setQtyError(""); }}
            placeholder={quantityPlaceholder(apiKey.exchange)}
            className={cn(
              "flex-1 px-3 py-1.5 bg-background border rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono",
              qtyInvalid ? "border-destructive" : "border-input",
            )}
          />
          <button
            type="button"
            onClick={() => adjust(stepFor(apiKey.exchange))}
            className="w-8 h-8 flex items-center justify-center border border-border rounded text-foreground hover:bg-muted transition-colors"
            aria-label="Increase quantity"
          >
            +
          </button>
          <button
            type="button"
            onClick={handleQtySave}
            disabled={qtyInvalid || !qtyDirty || updateQty.isPending}
            className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {updateQty.isPending ? "Saving…" : "Save"}
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 mt-1">
          <p className="text-[10px] text-muted-foreground">
            {quantityHint(apiKey.exchange)}
            {(apiKey.tradeQuantity == null || apiKey.tradeQuantity === "") && " · Currently using your account default"}
          </p>
          <button
            type="button"
            onClick={() => setShowSizingGuide((v) => !v)}
            className="flex items-center gap-1 text-[10px] text-primary hover:underline shrink-0"
          >
            <Info className="w-3 h-3" />
            {showSizingGuide ? "Hide" : "How quantity works"}
          </button>
        </div>
        {qtyError && <p className="text-[11px] text-destructive mt-1">{qtyError}</p>}
        {qtySaved && <p className="text-[11px] text-green-400 mt-1">Quantity updated</p>}
        {showSizingGuide && (
          <div className="mt-2.5">
            <SizingGuide exchange={apiKey.exchange as "delta_exchange" | "binance_futures"} />
          </div>
        )}
      </div>

      <RiskControls apiKey={apiKey} onChanged={onChanged} />

      {verifyResult && (
        <div className={cn(
          "mt-3 px-3 py-2.5 rounded border flex items-start gap-2",
          verifyResult.valid ? "bg-green-500/5 border-green-500/20" : "bg-destructive/5 border-destructive/20",
        )}>
          {verifyResult.valid
            ? <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
            : <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />}
          <div className="flex-1 min-w-0">
            <p className={cn("text-xs font-medium", verifyResult.valid ? "text-green-400" : "text-destructive")}>
              {verifyResult.valid ? "Connection verified" : "Connection failed"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{verifyResult.message}</p>
            {verifyResult.balance && (
              <p className="text-xs text-foreground font-medium mt-0.5">Balance: {verifyResult.balance}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const { data: list, isLoading } = useQuery<ListResponse>({
    queryKey: LIST_KEY,
    queryFn: () => apiFetch<ListResponse>("/api-keys/list"),
  });

  const { data: serverIPs, isLoading: ipsLoading, refetch: refetchIPs } = useQuery<ServerIPs>({
    queryKey: ["server-ip"],
    queryFn: () => apiFetch<ServerIPs>("/server-ip"),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  const [label, setLabel] = useState("");
  const [exchange, setExchange] = useState<"delta_exchange" | "binance_futures">("delta_exchange");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [tradeQuantity, setTradeQuantity] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const limit = list?.limit ?? 3;
  const used = list?.used ?? 0;
  const canAddMore = list?.canAddMore ?? true;

  const addKey = useMutation({
    mutationFn: () => apiFetch("/api-keys/add", {
      method: "POST",
      body: JSON.stringify({
        apiKey: apiKey.trim(),
        apiSecret: apiSecret.trim(),
        exchange,
        label: label.trim() || undefined,
        tradeQuantity: tradeQuantity.trim() === "" ? undefined : Number(tradeQuantity),
      }),
    }),
    onSuccess: () => {
      setLabel("");
      setApiKey("");
      setApiSecret("");
      setTradeQuantity("");
      setError("");
      setSuccess("Exchange account connected and encrypted securely");
      queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
    onError: (err: Error) => {
      setError(err.message);
      setSuccess("");
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    addKey.mutate();
  };

  const refreshList = () => queryClient.invalidateQueries({ queryKey: LIST_KEY });

  return (
    <AppLayout>
      <div className="p-6 max-w-2xl">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Exchange Accounts</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Connect up to {limit} exchange accounts. Trades execute on every connected account.
            </p>
          </div>
          <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-1 rounded">
            {used} / {limit}
          </span>
        </div>

        {/* Existing accounts */}
        {isLoading ? (
          <div className="bg-card border border-border rounded-lg p-6 mb-4">
            <div className="h-10 bg-muted/40 animate-pulse rounded" />
          </div>
        ) : list && list.keys.length > 0 ? (
          <div className="space-y-3 mb-4">
            {list.keys.map((k) => (
              <AccountCard key={k.id} apiKey={k} onChanged={refreshList} />
            ))}
          </div>
        ) : null}

        {/* Add new account */}
        {canAddMore ? (
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <Plus className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-medium text-foreground">
                {used === 0 ? "Connect your first exchange account" : "Connect another account"}
              </h2>
            </div>

            <div className="mb-4 space-y-3">
              <div className="p-3 bg-muted/30 border border-border rounded text-xs text-muted-foreground">
                {exchange === "binance_futures" ? (
                  <>
                    Get your USD-M Futures API keys from{" "}
                    <a
                      href="https://www.binance.com/en/my/settings/api-management"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline inline-flex items-center gap-1"
                    >
                      Binance API Management <ExternalLink className="w-3 h-3" />
                    </a>
                    {" "}— enable <strong className="text-foreground">Futures trading</strong> permission and disable Withdrawals. See the full{" "}
                    <a href="/how-to-connect-binance" className="text-primary hover:underline">step-by-step guide</a>.
                  </>
                ) : (
                  <>
                    Get your API keys from{" "}
                    <a
                      href="https://www.delta.exchange"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline inline-flex items-center gap-1"
                    >
                      Delta Exchange <ExternalLink className="w-3 h-3" />
                    </a>
                    {" "}under Account Settings → API Keys. See the full{" "}
                    <a href="/how-to-connect-delta" className="text-primary hover:underline">step-by-step guide</a>.
                  </>
                )}
                {" "}Your keys are encrypted with AES-256 before storage.
              </div>

              {/* Inline expandable setup checklist — mirrors the standalone /how-to-connect-* pages
                  so users get the most important steps without leaving the form. */}
              <ConnectInstructions exchange={exchange} />

              <div className="p-3 bg-primary/5 border border-primary/20 rounded">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold text-foreground">
                      {exchange === "binance_futures"
                        ? "Whitelist our server IPs on Binance"
                        : "Whitelist our server IPs on Delta Exchange"}
                    </span>
                  </div>
                  <button onClick={() => refetchIPs()} className="text-muted-foreground hover:text-foreground transition-colors" title="Refresh IPs">
                    <RefreshCw className={cn("w-3 h-3", ipsLoading && "animate-spin")} />
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground mb-2">
                  Add <strong className="text-foreground">both IPs</strong> to the{" "}
                  <strong className="text-foreground">
                    {exchange === "binance_futures" ? "Restrict access to trusted IPs only" : "Whitelisted IPs"}
                  </strong>
                  {" "}field when creating your API key.
                </p>
                {ipsLoading ? (
                  <div className="h-10 bg-muted/40 animate-pulse rounded" />
                ) : (
                  <div className="space-y-2">
                    {serverIPs?.ipv4 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wider">IPv4</p>
                        <div className="flex items-center justify-between bg-background border border-input rounded px-3 py-2">
                          <code className="text-sm font-mono font-semibold text-primary tracking-wider">{serverIPs.ipv4}</code>
                          <CopyButton text={serverIPs.ipv4} />
                        </div>
                      </div>
                    )}
                    {serverIPs?.ipv6 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wider">IPv6</p>
                        <div className="flex items-center justify-between bg-background border border-input rounded px-3 py-2">
                          <code className="text-xs font-mono font-semibold text-primary break-all">{serverIPs.ipv6}</code>
                          <CopyButton text={serverIPs.ipv6} />
                        </div>
                      </div>
                    )}
                    {!serverIPs?.ipv4 && !serverIPs?.ipv6 && (
                      <p className="text-xs text-muted-foreground">Could not detect server IPs. Try refreshing.</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="mb-4 px-3 py-2.5 bg-destructive/10 border border-destructive/20 rounded text-sm text-destructive">
                {error}
              </div>
            )}

            {success && (
              <div className="mb-4 px-3 py-2.5 bg-green-500/10 border border-green-500/20 rounded text-sm text-green-400">
                {success}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                  Exchange
                </label>
                <select
                  value={exchange}
                  onChange={(e) => setExchange(e.target.value as "delta_exchange" | "binance_futures")}
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="delta_exchange">Delta Exchange (India / Global)</option>
                  <option value="binance_futures">Binance USD-M Futures</option>
                </select>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {exchange === "binance_futures"
                    ? "Binance USD-M Futures — quantity is in base asset (e.g. 0.01 BTC). Min step size enforced per symbol."
                    : "Delta Exchange — quantity is the number of contracts."}
                </p>
              </div>

              {/* Show the per-exchange contract-size cheat sheet up front so users
                  pick a sensible quantity before they save. */}
              <SizingGuide exchange={exchange} />

              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                  Account Nickname (optional)
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={e => setLabel(e.target.value)}
                  maxLength={50}
                  placeholder="e.g. Main account, Bybit sub-1"
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                  API Key
                </label>
                <input
                  type="text"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  required
                  placeholder={exchange === "binance_futures" ? "Enter your Binance API key" : "Enter your Delta Exchange API key"}
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                  API Secret
                </label>
                <input
                  type="password"
                  value={apiSecret}
                  onChange={e => setApiSecret(e.target.value)}
                  required
                  placeholder={exchange === "binance_futures" ? "Enter your Binance API secret" : "Enter your Delta Exchange API secret"}
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                  Quantity per signal (optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step={exchange === "binance_futures" ? "0.001" : "1"}
                  value={tradeQuantity}
                  onChange={e => setTradeQuantity(e.target.value)}
                  placeholder={quantityPlaceholder(exchange)}
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {quantityHint(exchange)}. Leave blank to use your account default — you can edit this on the account card after connecting.
                </p>
              </div>

              <button
                type="submit"
                disabled={addKey.isPending}
                className="w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {addKey.isPending ? "Saving…" : "Connect account"}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg p-5 text-center">
            <Key className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-foreground font-medium">You've reached the {limit}-account limit</p>
            <p className="text-xs text-muted-foreground mt-1">
              Remove an existing account above before connecting another.
            </p>
          </div>
        )}

        {!isLoading && (
          <div className="mt-3 text-xs text-muted-foreground text-center">
            All API keys are encrypted with AES-256 and never stored in plaintext
          </div>
        )}
      </div>
    </AppLayout>
  );
}
