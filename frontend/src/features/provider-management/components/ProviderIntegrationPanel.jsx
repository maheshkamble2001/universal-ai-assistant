import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import ProviderCredentialManager from "./ProviderCredentialManager";
import ProviderReportingCredentialManager from "./ProviderReportingCredentialManager";

const providersConfig = {
  "google-gemini": { packageName: "@google/genai", version: "^2.32.0", envKey: "GEMINI_API_KEY", baseUrl: "https://generativelanguage.googleapis.com/", baseUrlEnv: "GEMINI_BASE_URL", auth: "Google GenAI SDK · API key" },
  groq: { packageName: "groq-sdk", version: "^1.6.0", envKey: "GROQ_API_KEY", baseUrl: "https://api.groq.com/openai/v1/", baseUrlEnv: "GROQ_BASE_URL", auth: "Groq SDK · API key" },
  openai: { packageName: "openai", version: "^7.69.0", envKey: "OPENAI_API_KEY", baseUrl: "https://api.openai.com/v1/", baseUrlEnv: "OPENAI_BASE_URL", auth: "OpenAI-compatible SDK · API key" },
  deepseek: { packageName: "Built-in HTTP adapter", version: "No additional SDK", envKey: "DEEPSEEK_API_KEY", baseUrl: "https://api.deepseek.com/v1/", baseUrlEnv: "DEEPSEEK_BASE_URL", auth: "Bearer token · API key" },
  anthropic: { packageName: "Built-in HTTP adapter", version: "No additional SDK", envKey: "ANTHROPIC_API_KEY", baseUrl: "https://api.anthropic.com/v1/", baseUrlEnv: "ANTHROPIC_BASE_URL", auth: "Anthropic API key + version header" },
  "nvidia-nim": { packageName: "Built-in HTTP adapter", version: "No additional SDK", envKey: "NVIDIA_API_KEY (or NVIDIA_NIM_API_KEY)", baseUrl: "https://integrate.api.nvidia.com/v1/", baseUrlEnv: "NVIDIA_NIM_BASE_URL", auth: "Bearer token · API key" },
};

export default function ProviderIntegrationPanel() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest("/admin/ai-providers")
      .then((result) => {
        if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Could not load provider integration metadata.");
        if (active) setProviders(result.data);
      })
      .catch((err) => { if (active) setError(err.message || "Could not load integration metadata."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const configuredCount = useMemo(() => providers.filter((item) => item.configured).length, [providers]);
  const envTemplate = useMemo(() => Object.values(providersConfig).map((item) => item.envKey.includes(" or ") ? item.envKey.split(" (or ") : [item.envKey]).flat().map((key) => key.trim().replace(/\)$/, "")).filter((key, index, all) => all.indexOf(key) === index).map((key) => key + "=").join("\n"), []);

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText("# Add your keys locally. Never commit this file.\n" + envTemplate);
      setCopied(true);
    } catch {
      setError("Clipboard access is unavailable. Copy the variable names shown below manually.");
    }
  }

  return <section className="space-y-5 rounded-2xl border border-border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold">SDK, API & Credentials</h2><p className="mt-1 text-sm text-muted-foreground">Runtime integration inventory and safe credential configuration status from the backend.</p></div>
      <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{loading ? "Loading…" : configuredCount + " / " + providers.length + " configured"}</span>
    </div>
    {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-medium">Credential setup</h3><p className="mt-1 text-sm text-muted-foreground">Add keys to <code>backend-new/.env</code> on your machine, then restart backend-new. Secret values are never fetched into this page.</p></div><button type="button" onClick={copyTemplate} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">{copied ? "Copied variable names" : "Copy .env variable names"}</button></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(providersConfig).map(([id, item]) => <div key={id} className="rounded-lg border border-border bg-background p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{id}</p><code className="mt-1 block break-all text-xs">{item.envKey}</code><p className="mt-1 text-xs text-muted-foreground">Status: {providers.find((provider) => provider.id === id)?.configured ? "Configured" : "Not configured"}</p></div>)}</div>
    </div>
    <ProviderCredentialManager />
    <ProviderReportingCredentialManager />
    <div className="space-y-3">
      <h3 className="font-medium">Provider SDK & API inventory</h3>
      {loading ? <p className="text-sm text-muted-foreground">Loading providers…</p> : providers.map((provider) => {
        const config = providersConfig[provider.id] || { packageName: "Provider adapter", version: "Check backend package manifest", envKey: "Provider-specific environment variable", baseUrl: "Provider-defined", baseUrlEnv: "Provider-defined", auth: "Provider adapter" };
        return <article key={provider.id} className="rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-semibold">{provider.name}</h4><p className="mt-1 text-xs text-muted-foreground">{provider.documentationUrl || "Documentation URL not registered"}</p></div><span className={provider.configured ? "rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-700" : "rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"}>{provider.configured ? "Credential configured" : "Credential missing"}</span></div>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div><p className="text-xs text-muted-foreground">SDK / adapter</p><p className="mt-1 font-medium">{config.packageName}</p><p className="text-xs text-muted-foreground">{config.version}</p></div>
            <div><p className="text-xs text-muted-foreground">API base URL</p><code className="mt-1 block break-all text-xs">{config.baseUrl}</code><p className="mt-1 text-xs text-muted-foreground">Override: {config.baseUrlEnv}</p></div>
            <div><p className="text-xs text-muted-foreground">Authentication</p><p className="mt-1">{config.auth}</p><code className="mt-1 block break-all text-xs">{config.envKey}</code></div>
            <div><p className="text-xs text-muted-foreground">Runtime status</p><p className="mt-1">{provider.status || (provider.configured ? "CONFIGURED" : "NOT_CONFIGURED")}</p><p className="text-xs text-muted-foreground">Credential presence only; connection not yet tested.</p></div>
          </div>
        </article>;
      })}
    </div>
    <p className="text-xs text-muted-foreground">Security: this screen never accepts or displays raw API keys. Do not paste secrets into chat, source code, screenshots or Git commits. SDK package metadata is from the backend dependency manifest; actual runtime installation is validated separately by provider setup tests.</p>
  </section>;
}
