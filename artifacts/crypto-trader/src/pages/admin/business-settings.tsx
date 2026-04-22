import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type BusinessSettings } from "@/lib/admin-fetch";
import { LogoMark } from "@/components/brand/logo";
import { Receipt, Save, CheckCircle2, XCircle, Loader2, Info, Upload, Image as ImageIcon, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_LOGO_BYTES = 5 * 1024 * 1024; // 5 MB cap (stored as data URL)
const ALLOWED_TYPES = ["image/png", "image/svg+xml", "image/jpeg", "image/webp"];

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

const INDIAN_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa",
  "Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala",
  "Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland",
  "Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura",
  "Uttar Pradesh","Uttarakhand","West Bengal",
  "Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu",
  "Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry",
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

export default function AdminBusinessSettingsPage() {
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  // form state
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [placeOfSupply, setPlaceOfSupply] = useState("");
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstRate, setGstRate] = useState("18");
  const [pricesIncludeTax, setPricesIncludeTax] = useState(true);
  const [invoicePrefix, setInvoicePrefix] = useState("INV");
  const [invoiceFooter, setInvoiceFooter] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    (async () => {
      try {
        const s = await adminApi.getBusinessSettings();
        setSettings(s);
        setBusinessName(s.businessName ?? "");
        setBusinessAddress(s.businessAddress ?? "");
        setBusinessEmail(s.businessEmail ?? "");
        setBusinessPhone(s.businessPhone ?? "");
        setGstin(s.gstin ?? "");
        setPanNumber(s.panNumber ?? "");
        setHsnCode(s.hsnCode ?? "");
        setPlaceOfSupply(s.placeOfSupply ?? "");
        setGstEnabled(!!s.gstEnabled);
        setGstRate(String(s.gstRate ?? "18"));
        setPricesIncludeTax(!!s.pricesIncludeTax);
        setInvoicePrefix(s.invoicePrefix ?? "INV");
        setInvoiceFooter(s.invoiceFooter ?? "");
        setLogoUrl(s.logoUrl ?? null);
        setFaviconUrl(s.faviconUrl ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load settings");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const updated = await adminApi.updateBusinessSettings({
        businessName, businessAddress, businessEmail, businessPhone,
        gstin, panNumber, hsnCode, placeOfSupply,
        gstEnabled, gstRate, pricesIncludeTax,
        invoicePrefix, invoiceFooter,
        logoUrl, faviconUrl,
      });
      setSettings(updated);
      setSavedAt(new Date());
      // Refresh the public branding cache so header/footer pick up the new logo immediately
      queryClient.invalidateQueries({ queryKey: ["public", "branding"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="p-6 flex items-center justify-center h-64 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6 max-w-3xl mx-auto">
        <div className="mb-6 flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-primary/10 flex items-center justify-center">
            <Receipt className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Business & Tax Settings</h1>
            <p className="text-xs text-muted-foreground">These details appear on every invoice email sent to customers.</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded border border-destructive/30 bg-destructive/10 text-sm text-destructive flex items-center gap-2">
            <XCircle className="w-4 h-4" /> {error}
          </div>
        )}
        {savedAt && !error && (
          <div className="mb-4 p-3 rounded border border-emerald-500/30 bg-emerald-500/10 text-sm text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Saved · {savedAt.toLocaleTimeString()}
          </div>
        )}

        {/* ── Brand & Logo ───────────────────────────────────────────── */}
        <section className="mb-6 p-5 rounded-lg border border-border bg-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-primary" /> Brand & Logo
            </h2>
            <span className="text-[11px] text-muted-foreground">PNG / SVG / JPG · up to 256 KB</span>
          </div>

          {logoError && (
            <div className="p-2.5 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive flex items-center gap-2">
              <XCircle className="w-3.5 h-3.5" /> {logoError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* MAIN LOGO */}
            <div className="p-4 rounded border border-border bg-background/40 space-y-3">
              <p className="text-xs font-medium text-foreground">Header / Footer Logo</p>
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center gap-1 p-3 rounded bg-background border border-border">
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo preview" className="w-14 h-14 object-contain" />
                  ) : (
                    <LogoMark size="xl" />
                  )}
                  <span className="text-[10px] text-muted-foreground">Preview</span>
                </div>
                <div className="flex-1 space-y-2">
                  <input ref={fileInputRef} type="file" accept={ALLOWED_TYPES.join(",")} className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setLogoError("");
                      if (!ALLOWED_TYPES.includes(f.type)) { setLogoError("Use PNG, SVG, JPG or WebP."); return; }
                      if (f.size > MAX_LOGO_BYTES) { setLogoError(`File too large (${Math.round(f.size/1024)} KB). Max 256 KB.`); return; }
                      try { setLogoUrl(await fileToDataUrl(f)); } catch { setLogoError("Could not read file."); }
                      e.target.value = "";
                    }}
                  />
                  <button onClick={() => fileInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium border border-primary/30">
                    <Upload className="w-3.5 h-3.5" /> Upload Image
                  </button>
                  <input type="url" placeholder="…or paste image URL"
                    value={logoUrl && !logoUrl.startsWith("data:") ? logoUrl : ""}
                    onChange={e => setLogoUrl(e.target.value || null)}
                    className="w-full bg-background border border-border rounded px-2.5 py-1.5 text-xs" />
                  {logoUrl && (
                    <button onClick={() => setLogoUrl(null)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-3 h-3" /> Reset to default mark
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Auto-fits to the navigation, footer, and email logos. Square images work best (1:1).
              </p>
            </div>

            {/* FAVICON */}
            <div className="p-4 rounded border border-border bg-background/40 space-y-3">
              <p className="text-xs font-medium text-foreground">Browser Tab Favicon</p>
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center gap-1 p-3 rounded bg-background border border-border">
                  {faviconUrl ? (
                    <img src={faviconUrl} alt="Favicon preview" className="w-10 h-10 object-contain" />
                  ) : (
                    <div className="w-10 h-10 rounded bg-primary/80" />
                  )}
                  <span className="text-[10px] text-muted-foreground">Preview</span>
                </div>
                <div className="flex-1 space-y-2">
                  <input ref={faviconInputRef} type="file" accept="image/png,image/svg+xml,image/x-icon" className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setLogoError("");
                      if (f.size > MAX_LOGO_BYTES) { setLogoError(`Favicon too large. Max 256 KB.`); return; }
                      try { setFaviconUrl(await fileToDataUrl(f)); } catch { setLogoError("Could not read file."); }
                      e.target.value = "";
                    }}
                  />
                  <button onClick={() => faviconInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium border border-primary/30">
                    <Upload className="w-3.5 h-3.5" /> Upload Favicon
                  </button>
                  {faviconUrl && (
                    <button onClick={() => setFaviconUrl(null)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-3 h-3" /> Reset to default
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Recommended: 64×64 PNG or SVG. Shows in the browser tab and bookmarks.
              </p>
            </div>
          </div>

          <div className="p-3 rounded border border-border bg-background/50 flex gap-2 text-xs text-muted-foreground">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
            <p>
              Click <b>Save Settings</b> below to apply. Changes appear sitewide within 60 seconds (header, footer,
              tab icon). The logo auto-scales to every size — no need to upload multiple versions.
            </p>
          </div>
        </section>

        <section className="mb-6 p-5 rounded-lg border border-border bg-card space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Business Identity</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Business Name" hint="As registered (e.g. ALPHARAPID Technologies Pvt Ltd).">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm"
                value={businessName} onChange={e => setBusinessName(e.target.value)} />
            </Field>
            <Field label="Place of Supply (Your State)" hint="Used to decide CGST+SGST vs IGST on invoices.">
              <select className="w-full bg-background border border-border rounded px-3 py-2 text-sm"
                value={placeOfSupply} onChange={e => setPlaceOfSupply(e.target.value)}>
                <option value="">— Select —</option>
                {INDIAN_STATES.map(s => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Email">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm"
                value={businessEmail} onChange={e => setBusinessEmail(e.target.value)} />
            </Field>
            <Field label="Phone">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm"
                value={businessPhone} onChange={e => setBusinessPhone(e.target.value)} />
            </Field>
          </div>
          <Field label="Registered Address" hint="Multi-line. Shows on the invoice 'From' block.">
            <textarea className="w-full bg-background border border-border rounded px-3 py-2 text-sm font-mono" rows={3}
              value={businessAddress} onChange={e => setBusinessAddress(e.target.value)} />
          </Field>
        </section>

        <section className="mb-6 p-5 rounded-lg border border-border bg-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">GST / Tax Configuration</h2>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={gstEnabled} onChange={e => setGstEnabled(e.target.checked)} />
              <span className={cn("font-medium", gstEnabled ? "text-emerald-400" : "text-muted-foreground")}>
                {gstEnabled ? "GST enabled" : "GST disabled"}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="GSTIN">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm font-mono uppercase"
                placeholder="22AAAAA0000A1Z5" value={gstin} onChange={e => setGstin(e.target.value.toUpperCase())} />
            </Field>
            <Field label="PAN">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm font-mono uppercase"
                value={panNumber} onChange={e => setPanNumber(e.target.value.toUpperCase())} />
            </Field>
            <Field label="HSN / SAC Code" hint="997331 for IT/SaaS services.">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm font-mono"
                value={hsnCode} onChange={e => setHsnCode(e.target.value)} />
            </Field>
            <Field label="GST Rate (%)">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm" type="number" step="0.01"
                value={gstRate} onChange={e => setGstRate(e.target.value)} />
            </Field>
            <Field label="Tax Treatment" hint="If 'inclusive', plan prices already contain GST.">
              <select className="w-full bg-background border border-border rounded px-3 py-2 text-sm"
                value={pricesIncludeTax ? "incl" : "excl"}
                onChange={e => setPricesIncludeTax(e.target.value === "incl")}>
                <option value="incl">Prices include GST</option>
                <option value="excl">Prices exclude GST (GST added on top)</option>
              </select>
            </Field>
          </div>

          <div className="p-3 rounded border border-border bg-background/50 flex gap-2 text-xs text-muted-foreground">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
            <p>
              When GST is enabled and the customer's state matches your Place of Supply, the invoice splits
              into CGST + SGST. Otherwise it shows a single IGST line. Customers can set their state from
              their profile to ensure correct categorisation.
            </p>
          </div>
        </section>

        <section className="mb-6 p-5 rounded-lg border border-border bg-card space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Invoice Customization</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Invoice Number Prefix">
              <input className="w-full bg-background border border-border rounded px-3 py-2 text-sm font-mono"
                value={invoicePrefix} onChange={e => setInvoicePrefix(e.target.value)} />
            </Field>
          </div>
          <Field label="Invoice Footer (small print)">
            <textarea className="w-full bg-background border border-border rounded px-3 py-2 text-sm" rows={2}
              placeholder="e.g. Subject to Mumbai jurisdiction. All values in INR."
              value={invoiceFooter} onChange={e => setInvoiceFooter(e.target.value)} />
          </Field>
        </section>

        <div className="flex justify-end">
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </div>
      </div>
    </AdminLayout>
  );
}
