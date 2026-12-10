import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

const fieldClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export default function ProviderCredentialManager() {
  const [providers, setProviders] = useState([]);
  const [values, setValues] = useState({});
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/admin/provider-management/models/providers");
      if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Could not load managed providers.");
      setProviders(result.data);
      const entries = await Promise.all(result.data.map(async (provider) => {
        try {
          const status = await apiRequest("/admin/provider-management/models/providers/" + encodeURIComponent(provider.id) + "/credentials");
          return [provider.id, status?.data || { configured: false }];
        } catch (err) {
          return [provider.id, { configured: false, unavailable: true, message: err.message }];
        }
      }));
      setStatuses(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message || "Could not load provider credentials.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save(provider) {
    const apiKey = String(values[provider.id] || "");
    if (!apiKey.trim()) {
      setError("Enter a provider API key before saving.");
      return;
    }
    setBusyId(provider.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/admin/provider-management/models/providers/" + encodeURIComponent(provider.id) + "/credentials", {
        method: "PUT",
        body: { apiKey },
      });
      if (!result?.success) throw new Error(result?.message || "Credential could not be saved.");
      setValues((current) => ({ ...current, [provider.id]: "" }));
      setStatuses((current) => ({ ...current, [provider.id]: result.data }));
      setNotice(provider.name + " credential encrypted and saved.");
    } catch (err) {
      setError(err.message || "Credential could not be saved.");
    } finally {
      setBusyId(null);
    }
  }

  async function clear(provider) {
    if (!statuses[provider.id]?.configured) return;
    if (!window.confirm("Clear the saved API credential for " + provider.name + "?")) return;
    setBusyId(provider.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/admin/provider-management/models/providers/" + encodeURIComponent(provider.id) + "/credentials", { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Credential could not be cleared.");
      setStatuses((current) => ({ ...current, [provider.id]: result.data }));
      setNotice(provider.name + " credential cleared.");
    } catch (err) {
      setError(err.message || "Credential could not be cleared.");
    } finally {
      setBusyId(null);
    }
  }

  return <section className="space-y-4 rounded-xl border border-border bg-background p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="font-semibold">Encrypted Provider Credentials</h3><p className="mt-1 text-sm text-muted-foreground">Set or rotate API keys. Keys are encrypted by the backend and never returned to this screen.</p></div>
      <button type="button" onClick={load} disabled={loading || busyId !== null} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50">Refresh status</button>
    </div>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}
    {loading ? <p className="text-sm text-muted-foreground">Loading managed providers…</p> : providers.length === 0 ? <p className="text-sm text-muted-foreground">No managed providers exist yet. Add providers in the Models section.</p> : <div className="space-y-3">
      {providers.map((provider) => {
        const status = statuses[provider.id] || {};
        const busy = busyId === provider.id;
        return <article key={provider.id} className="grid gap-3 rounded-xl border border-border p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end">
          <div><p className="font-medium">{provider.name}</p><p className="text-xs text-muted-foreground">{provider.slug}</p><p className={status.configured ? "mt-1 text-xs font-semibold text-emerald-700" : "mt-1 text-xs text-muted-foreground"}>{status.unavailable ? "Credential status unavailable" : status.configured ? "Credential saved · " + (status.credentialType || "encrypted") : "Not configured"}</p></div>
          <label className="space-y-1 text-xs text-muted-foreground">New API key / rotate credential<input type="password" autoComplete="new-password" value={values[provider.id] || ""} onChange={(event) => setValues((current) => ({ ...current, [provider.id]: event.target.value }))} placeholder={status.configured ? "Enter a new key to rotate" : "Paste API key"} className={fieldClass} /></label>
          <div className="flex gap-2"><button type="button" onClick={() => save(provider)} disabled={busy || !String(values[provider.id] || "").trim()} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Saving…" : "Save"}</button><button type="button" onClick={() => clear(provider)} disabled={busy || !status.configured} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-40">Clear</button></div>
        </article>;
      })}
    </div>}
    <p className="text-xs text-muted-foreground">Credential changes require the server-side ENCRYPTION_KEY. Keep that key backed up securely; changing or losing it makes previously stored credentials undecryptable. This panel never reads back an API key. Main AI (Anthropic) picks up a rotated credential on the next request without a restart. Restart backend-new after rotating credentials for other providers so their cached clients pick up the new key.</p>
  </section>;
}
