import { useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

const providers = [
  { slug: "openai", name: "OpenAI Organization Reporting", envName: "OPENAI_ADMIN_API_KEY", help: "Organization costs and usage reporting; separate from OPENAI_API_KEY." },
  { slug: "anthropic", name: "Anthropic Organization Reporting", envName: "ANTHROPIC_ADMIN_API_KEY", help: "Organization usage reporting; separate from ANTHROPIC_API_KEY." },
];
const fieldClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export default function ProviderReportingCredentialManager() {
  const [statuses, setStatuses] = useState({});
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const entries = await Promise.all(providers.map(async (provider) => {
        const response = await apiRequest("/admin/provider-management/models/reporting-credentials/" + provider.slug);
        return [provider.slug, response?.data || { configured: false }];
      }));
      setStatuses(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message || "Could not load organization reporting credential status. Apply the reporting credential database migration first.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function save(provider) {
    const apiKey = String(values[provider.slug] || "");
    if (!apiKey.trim()) return setError("Enter the organization reporting credential before saving.");
    setBusy(provider.slug); setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/reporting-credentials/" + provider.slug, {
        method: "PUT", body: { apiKey },
      });
      if (!response?.success) throw new Error(response?.message || "Could not save reporting credential.");
      setStatuses((current) => ({ ...current, [provider.slug]: response.data }));
      setValues((current) => ({ ...current, [provider.slug]: "" }));
      setNotice(provider.name + " credential encrypted and saved.");
    } catch (err) { setError(err.message || "Could not save reporting credential."); }
    finally { setBusy(""); }
  }

  async function clear(provider) {
    if (!statuses[provider.slug]?.configured) return;
    if (!window.confirm("Clear " + provider.name + " credential?")) return;
    setBusy(provider.slug); setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/reporting-credentials/" + provider.slug, { method: "DELETE" });
      if (!response?.success) throw new Error(response?.message || "Could not clear reporting credential.");
      setStatuses((current) => ({ ...current, [provider.slug]: response.data }));
      setNotice(provider.name + " credential cleared.");
    } catch (err) { setError(err.message || "Could not clear reporting credential."); }
    finally { setBusy(""); }
  }

  return <section className="space-y-3 rounded-xl border border-border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="font-semibold">Organization reporting credentials</h3><p className="mt-1 text-xs text-muted-foreground">Separate encrypted keys used only for provider usage/cost reports, never for model inference.</p></div>
      <button type="button" onClick={load} disabled={loading || Boolean(busy)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{loading ? "Refreshing…" : "Refresh"}</button>
    </div>
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}
    {providers.map((provider) => {
      const status = statuses[provider.slug] || {};
      const isBusy = busy === provider.slug;
      return <div key={provider.slug} className="grid gap-3 rounded-lg bg-muted/30 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end">
        <div><p className="text-sm font-medium">{provider.name}</p><p className="mt-1 text-xs text-muted-foreground">{status.configured ? "Encrypted credential saved" : "Not configured"}</p><p className="text-xs text-muted-foreground">{provider.help}</p></div>
        <label className="space-y-1 text-xs text-muted-foreground">New key / rotate<input type="password" autoComplete="new-password" className={fieldClass} value={values[provider.slug] || ""} onChange={(event) => setValues((current) => ({ ...current, [provider.slug]: event.target.value }))} placeholder={status.configured ? "Enter replacement key" : "Paste organization reporting key"} /></label>
        <div className="flex gap-2"><button type="button" onClick={() => save(provider)} disabled={isBusy || !String(values[provider.slug] || "").trim()} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{isBusy ? "Saving…" : "Save"}</button><button type="button" onClick={() => clear(provider)} disabled={isBusy || !status.configured} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-40">Clear</button></div>
      </div>;
    })}
    <p className="text-xs text-muted-foreground">Fallback environment variables: OPENAI_ADMIN_API_KEY and ANTHROPIC_ADMIN_API_KEY. Database credentials take precedence. ENCRYPTION_KEY must remain stable and backed up.</p>
  </section>;
}
