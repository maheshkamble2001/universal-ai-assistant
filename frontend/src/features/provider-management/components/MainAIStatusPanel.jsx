import { useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

export default function MainAIStatusPanel() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest("/ai/status")
      .then((result) => {
        if (!result?.success || !result?.data) throw new Error("Main AI status endpoint is unavailable.");
        if (active) setStatus(result.data);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Main AI runtime</p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">Primary assistant model</h2>
          <p className="mt-1 text-sm text-muted-foreground">Read-only runtime status from backend-new. Credentials are never returned.</p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          {loading ? "Checking…" : status?.configured ? "Configured" : unavailable ? "Not reachable" : "Not configured"}
        </span>
      </div>
      {status ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">Provider</p>
            <p className="mt-1 font-semibold text-foreground">{status.provider || status.providerId || "—"}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">Model ID</p>
            <p className="mt-1 break-all font-mono text-sm text-foreground">{status.model || "—"}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">Credential source</p>
            <p className="mt-1 break-all font-mono text-sm text-foreground">{status.credentialSource || "Not configured"}</p>
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground">
          {loading ? "Reading Main AI configuration…" : unavailable
            ? "The current API target did not return Main AI runtime status. Confirm VITE_API_BASE_URL points to backend-new and that you are signed in."
            : "Main AI status is not available."}
        </p>
      )}
      {status && !status.configured && (
        <p className="mt-3 text-xs text-amber-700">Add ANTHROPIC_API_KEY to backend-new/.env and restart the backend. Never enter the key in this page.</p>
      )}
    </section>
  );
}
