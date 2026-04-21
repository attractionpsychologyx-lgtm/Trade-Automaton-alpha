import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { adminApi, type BusinessSettings } from "@/lib/admin-fetch";
import { Receipt, Save, CheckCircle2, XCircle, Loader2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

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
      });
      setSettings(updated);
      setSavedAt(new Date());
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
