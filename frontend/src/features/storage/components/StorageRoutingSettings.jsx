import { useEffect, useMemo, useState } from "react";
import { secureApiRequest } from "../../../lib/secureTransport.js";

const CATEGORIES = [
  ["image", "Images"], ["video", "Videos"], ["audio", "Audio"], ["voice", "Voice"],
  ["document", "Documents"], ["spreadsheet", "Spreadsheets"], ["presentation", "Presentations"],
  ["developer", "Developer files"], ["archive", "Archives"], ["ai-generated", "AI generated files"],
];

export default function StorageRoutingSettings({ providerStatus }) {
  const providers = providerStatus?.providers || [];
  const available = providers.map((item) => item.id);
  const [defaultId, setDefaultId] = useState("");
  const [fallbacks, setFallbacks] = useState([]);
  const [categoryMap, setCategoryMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const envText = useMemo(() => [
    "# Storage routing — backend-new/.env",
    `STORAGE_DEFAULT_PROVIDER="${defaultId}"`,
    `STORAGE_FALLBACK_PROVIDERS="${fallbacks.join(",")}"`,
    `STORAGE_CATEGORY_PROVIDER_MAP='${JSON.stringify(Object.fromEntries(Object.entries(categoryMap).filter(([, id]) => id)))}'`,
  ].join("\n"), [defaultId, fallbacks, categoryMap]);

  useEffect(() => {
    const saved = providerStatus?.persistedRouting || providerStatus?.routing;
    if (!saved) {
      if (providerStatus?.selectedProviderId) setDefaultId(providerStatus.selectedProviderId);
      return;
    }
    setDefaultId(saved.defaultProviderId || providerStatus?.selectedProviderId || "");
    setFallbacks(Array.isArray(saved.fallbackProviderIds) ? saved.fallbackProviderIds : []);
    setCategoryMap(saved.categoryProviderMap && typeof saved.categoryProviderMap === "object" ? saved.categoryProviderMap : {});
  }, [providerStatus?.persistedRouting, providerStatus?.routing, providerStatus?.selectedProviderId]);

  function toggleFallback(id, checked) {
    setFallbacks((current) => checked ? [...current.filter((value) => value !== id), id] : current.filter((value) => value !== id));
  }

  async function saveRouting() {
    setSaving(true);
    setSaveMessage("");
    try {
      const routing = {
        defaultProviderId: defaultId,
        fallbackProviderIds: fallbacks,
        categoryProviderMap: Object.fromEntries(Object.entries(categoryMap).filter(([, id]) => id)),
      };
      const result = await secureApiRequest("/storage/providers/routing", { method: "PUT", body: { routing } });
      setSaveMessage(result?.message || "Routing saved.");
    } catch (error) {
      setSaveMessage(error?.message || "Could not save routing.");
    } finally {
      setSaving(false);
    }
  }

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(envText);
      setSaveMessage("Backend .env configuration copied.");
    } catch {
      setSaveMessage("Clipboard access is unavailable in this browser.");
    }
  }

  if (!providers.length) {
    return <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">No backend storage providers are registered. Configure at least one provider on the backend first.</section>;
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div>
        <h2 className="font-semibold">Storage Location Routing</h2>
        <p className="mt-1 text-xs text-slate-500">System-wide routing. Only Master Admin can save changes. Credentials and physical paths remain on the backend.</p>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Default provider</label>
        <select value={defaultId} onChange={(event) => setDefaultId(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
          {available.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Fallback providers (priority order)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {providers.filter((item) => item.id !== defaultId).map((item) => (
            <label key={item.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-700">
              <input type="checkbox" checked={fallbacks.includes(item.id)} onChange={(event) => toggleFallback(item.id, event.target.checked)} />
              <span>{item.id}</span><span className="ml-auto text-xs text-slate-500">{item.type}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Provider by file category (optional)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {CATEGORIES.map(([category, label]) => (
            <label key={category} className="text-sm">
              <span className="mb-1 block text-slate-600 dark:text-slate-300">{label}</span>
              <select value={categoryMap[category] || ""} onChange={(event) => setCategoryMap((current) => ({ ...current, [category]: event.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="">Use default / fallback</option>
                {available.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={saveRouting} disabled={saving || !defaultId} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save routing"}</button>
        <button type="button" onClick={copyConfig} className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700">Copy .env config</button>
        {saveMessage && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">{saveMessage}</p>}
      </div>
      <details className="rounded-xl bg-slate-950 p-3">
        <summary className="cursor-pointer text-xs font-semibold text-slate-200">Backend .env configuration preview</summary>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all text-xs text-slate-100">{envText}</pre>
      </details>
    </section>
  );
}
