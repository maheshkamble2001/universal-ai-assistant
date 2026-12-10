import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function Status({ enabled }) {
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${enabled ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}><span className={`h-2 w-2 rounded-full ${enabled ? "bg-emerald-500" : "bg-amber-500"}`} />{enabled ? "Enabled" : "Disabled"}</span>;
}

function Detail({ label, value }) {
  return <div className="rounded-xl border border-border bg-background/70 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 break-words text-sm font-semibold text-foreground">{value ?? "Unavailable"}</p></div>;
}

export default function EncryptionManagerPage() {
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPolicy = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/admin/infrastructure/security");
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load encryption configuration.");
      setPolicy(result.data);
    } catch (err) {
      setError(err.message || "Unable to load encryption configuration.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPolicy(); }, [loadPolicy]);

  return (
    <AdminPageContainer>
      <PageHeader title="Encryption Manager" description="Review the backend encryption policy and the cryptographic configuration used by encrypted chat." actions={<button type="button" onClick={loadPolicy} disabled={loading} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50">Refresh status</button>} />
      {error && <ErrorState message={error} onRetry={loadPolicy} />}
      {loading ? <LoadingState message="Reading encryption policy..." /> : policy ? (
        <>
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-base font-semibold text-foreground">Encrypted chat transport policy</h2><p className="mt-1 text-sm text-muted-foreground">The setting is read from the backend environment. Legacy backend encryption currently protects the encrypted chat endpoint; it does not mean every legacy REST endpoint is encrypted.</p></div>
              <Status enabled={policy.transportEncryptionEnabled} />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Detail label="Key exchange" value={policy.keyExchange} />
              <Detail label="Key derivation" value={policy.keyDerivation} />
              <Detail label="Payload cipher" value={policy.payloadCipher} />
              <Detail label="Session lifetime" value={`${policy.sessionTtlSeconds} seconds`} />
            </div>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Configuration</h2>
            <p className="mt-1 text-sm text-muted-foreground">To enable or disable the new backend transport policy, update ENCRYPTION_ENABLED in backend-new and restart that service. Legacy encrypted chat keeps its existing session-based encryption flow.</p>
            <div className="mt-4 rounded-xl border border-border bg-background p-4">
              <p className="font-mono text-sm text-foreground">ENCRYPTION_ENABLED={policy.transportEncryptionEnabled ? "true" : "false"}</p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">The new backend requires Redis for short-lived encrypted session keys when enabled. Keep every deployment behind HTTPS; payload encryption does not replace TLS.</p>
            </div>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Security notes</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Session keys are derived per client session using ECDH P-256 and HKDF-SHA-256.</li>
              <li>Payloads use AES-256-GCM authenticated encryption.</li>
              <li>Encryption session keys are stored in Redis with a short expiry; the UI never reads or displays those keys.</li>
              <li>Use HTTPS in every non-local environment and protect the backend environment file.</li>
            </ul>
          </section>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
