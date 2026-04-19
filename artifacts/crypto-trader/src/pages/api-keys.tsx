import { useState } from "react";
import { useGetApiKey, useSaveApiKey, useDeleteApiKey, useVerifyApiKey, getGetApiKeyQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Key, Shield, Trash2, CheckCircle2, XCircle, ExternalLink, Copy, Check, Info, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface ServerIPs { ipv4?: string; ipv6?: string; static?: boolean; }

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

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const { data: apiKeyInfo, isLoading } = useGetApiKey();
  const saveApiKey = useSaveApiKey();
  const deleteApiKey = useDeleteApiKey();
  const verifyApiKey = useVerifyApiKey();

  const { data: serverIPs, isLoading: ipsLoading, refetch: refetchIPs } = useQuery<ServerIPs>({
    queryKey: ["server-ip"],
    queryFn: async () => {
      const res = await fetch("/api/server-ip", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<ServerIPs>;
    },
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; message: string; balance?: string | null } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    saveApiKey.mutate(
      { data: { apiKey, apiSecret, exchange: "delta_exchange" } },
      {
        onSuccess: () => {
          setApiKey("");
          setApiSecret("");
          setSuccess("API keys saved and encrypted securely");
          queryClient.invalidateQueries({ queryKey: getGetApiKeyQueryKey() });
        },
        onError: (err: unknown) => {
          const e = err as { response?: { data?: { message?: string } } };
          setError(e.response?.data?.message || "Failed to save API keys");
        },
      }
    );
  };

  const handleDelete = () => {
    if (!confirm("Are you sure you want to delete your API keys? This will also disable trading.")) return;
    deleteApiKey.mutate(undefined, {
      onSuccess: () => {
        setVerifyResult(null);
        setSuccess("API keys deleted");
        queryClient.invalidateQueries({ queryKey: getGetApiKeyQueryKey() });
      },
    });
  };

  const handleVerify = () => {
    setVerifyResult(null);
    verifyApiKey.mutate(undefined, {
      onSuccess: (data) => {
        setVerifyResult(data);
      },
      onError: () => {
        setVerifyResult({ valid: false, message: "Verification request failed" });
      },
    });
  };

  return (
    <AppLayout>
      <div className="p-6 max-w-2xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-foreground">API Keys</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Connect your Delta Exchange account</p>
        </div>

        {apiKeyInfo?.hasApiKey && (
          <div className="bg-card border border-border rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-green-500/10 rounded flex items-center justify-center">
                  <Shield className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">API keys connected</p>
                  <p className="text-xs text-muted-foreground font-mono">{apiKeyInfo.maskedApiKey}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleVerify}
                  disabled={verifyApiKey.isPending}
                  className="text-xs px-3 py-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 rounded transition-colors disabled:opacity-50"
                >
                  {verifyApiKey.isPending ? "Verifying..." : "Test connection"}
                </button>
                <button
                  onClick={handleDelete}
                  className="p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {verifyResult && (
              <div className={cn(
                "mt-3 px-3 py-2.5 rounded border flex items-start gap-2",
                verifyResult.valid
                  ? "bg-green-500/5 border-green-500/20"
                  : "bg-destructive/5 border-destructive/20"
              )}>
                {verifyResult.valid
                  ? <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
                  : <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                }
                <div className="flex-1 min-w-0">
                  <p className={cn("text-xs font-medium", verifyResult.valid ? "text-green-400" : "text-destructive")}>
                    {verifyResult.valid ? "Connection verified" : "Connection failed"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{verifyResult.message}</p>
                  {verifyResult.balance && (
                    <p className="text-xs text-foreground font-medium mt-0.5">Balance: {verifyResult.balance}</p>
                  )}
                  {!verifyResult.valid && (
                    <div className="mt-2 space-y-0.5">
                      <p className="text-[11px] text-muted-foreground">Common fixes:</p>
                      <p className="text-[11px] text-muted-foreground">
                        • Make sure you whitelisted{" "}
                        {serverIPs?.ipv4 && <span className="font-mono text-foreground">{serverIPs.ipv4}</span>}
                        {serverIPs?.ipv4 && serverIPs?.ipv6 && <span> and </span>}
                        {serverIPs?.ipv6 && <span className="font-mono text-foreground">{serverIPs.ipv6}</span>}
                        {!serverIPs?.ipv4 && !serverIPs?.ipv6 && <span className="font-mono text-foreground">our server IPs</span>}
                        {" "}on Delta Exchange
                      </p>
                      <p className="text-[11px] text-muted-foreground">• Enable the <strong className="text-foreground">Trading</strong> permission on your API key</p>
                      <p className="text-[11px] text-muted-foreground">• Double-check the API key and secret are copied correctly</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Key className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-medium text-foreground">
              {apiKeyInfo?.hasApiKey ? "Update API keys" : "Add API keys"}
            </h2>
          </div>

          <div className="mb-4 space-y-3">
            <div className="p-3 bg-muted/30 border border-border rounded text-xs text-muted-foreground">
              Get your API keys from{" "}
              <a
                href="https://www.delta.exchange"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                Delta Exchange <ExternalLink className="w-3 h-3" />
              </a>
              {" "}under Account Settings → API Keys. Your keys are encrypted with AES-256 before storage.
            </div>

            <div className="p-3 bg-primary/5 border border-primary/20 rounded">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-semibold text-foreground">Whitelist our server IPs on Delta Exchange</span>
                  {serverIPs?.static && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-green-500/15 text-green-400 rounded font-medium">STATIC</span>
                  )}
                </div>
                {!serverIPs?.static && (
                  <button onClick={() => refetchIPs()} className="text-muted-foreground hover:text-foreground transition-colors" title="Refresh IPs">
                    <RefreshCw className={cn("w-3 h-3", ipsLoading && "animate-spin")} />
                  </button>
                )}
              </div>
              {!serverIPs?.static && (
                <p className="text-[10px] text-amber-400/80 mb-2">
                  ⚠ Dynamic IP — may change on redeployment. Ask your admin to set a static IP via SERVER_IPV4/SERVER_IPV6 env vars.
                </p>
              )}
              <p className="text-[11px] text-muted-foreground mb-2">
                Add <strong className="text-foreground">both IPs</strong> to the <strong className="text-foreground">Whitelisted IPs</strong> field when creating your Delta Exchange API key.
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
                API Key
              </label>
              <input
                type="text"
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                required
                placeholder="Enter your Delta Exchange API key"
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
                placeholder="Enter your Delta Exchange API secret"
                className="w-full px-3 py-2 bg-background border border-input rounded text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={saveApiKey.isPending}
              className="w-full py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saveApiKey.isPending ? "Saving..." : apiKeyInfo?.hasApiKey ? "Update keys" : "Save keys"}
            </button>
          </form>
        </div>

        {!isLoading && !apiKeyInfo?.hasApiKey && (
          <div className="mt-3 text-xs text-muted-foreground text-center">
            Your API keys are encrypted with AES-256 and never stored in plaintext
          </div>
        )}
      </div>
    </AppLayout>
  );
}
