import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

const setups = [
  {
    id: "google-gemini-chat",
    name: "Google Gemini",
    purpose: "Chat Generation",
    sdk: "@google/genai",
    sdkVersion: "2.31.0",
    apiVersion: "v1beta (Google GenAI SDK default)",
    url: "https://ai.google.dev/gemini-api/docs",
    configuration: "Not verified by repository scan",
    code: [
      "backend/src/modules/ai/services/aiProviderOrchestrator.js",
      "backend/testGemini.js",
    ],
    testing: "Scanner tests passed (2); live API not tested",
    env: ["GEMINI_API_KEY", "GEMINI_MODEL"],
  },
  {
    id: "google-gemini-embeddings",
    name: "Google Gemini",
    purpose: "Knowledge Embeddings",
    sdk: "@google/genai",
    sdkVersion: "2.31.0",
    apiVersion: "Not pinned in repository",
    url: "https://ai.google.dev/gemini-api/docs/embeddings",
    configuration: "Not verified by repository scan",
    code: [
      "backend/src/modules/ai/services/knowledgeEmbeddingService.js",
      "backend/.env.example",
    ],
    testing: "Live API not tested; disabled by default in example env",
    env: [
      "GEMINI_API_KEY",
      "GEMINI_EMBEDDING_MODEL",
      "GEMINI_EMBEDDING_DIMENSIONS",
      "KNOWLEDGE_EMBEDDINGS_ENABLED",
    ],
  },
,
  { id: "groq", name: "Groq", purpose: "Hosted Chat API", sdk: "OpenAI-compatible REST", sdkVersion: "Shared provider transport", apiVersion: "v1", url: "https://console.groq.com/docs", configuration: "GROQ_API_KEY", code: ["backend/src/utils/configuredProviderRequest.js", "backend/src/utils/testAiProvider.js"], testing: "Live chat test available; requires a Groq model ID", env: ["GROQ_API_KEY", "GROQ_MODEL"] },
  { id: "nvidia-nim", name: "NVIDIA NIM", purpose: "Developer inference", sdk: "OpenAI-compatible REST", sdkVersion: "Shared provider transport", apiVersion: "v1", url: "https://build.nvidia.com/", configuration: "NVIDIA_API_KEY", code: ["backend/src/utils/configuredProviderRequest.js", "backend/src/utils/testAiProvider.js"], testing: "Live chat test available; verify model entitlement and free access first", env: ["NVIDIA_API_KEY", "NVIDIA_MODEL"] },
  { id: "cohere", name: "Cohere", purpose: "Trial / Evaluation", sdk: "OpenAI-compatible REST", sdkVersion: "Shared provider transport", apiVersion: "Compatibility v1", url: "https://docs.cohere.com/", configuration: "COHERE_API_KEY", code: ["backend/src/utils/configuredProviderRequest.js", "backend/src/utils/testAiProvider.js"], testing: "Live chat test available; trial/evaluation limits apply", env: ["COHERE_API_KEY", "COHERE_MODEL"] }];

function Status({ children, tone = "neutral" }) {
  const styles = {
    neutral: "border-border bg-muted text-muted-foreground",
    success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    warning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${styles[tone]}`}>
      {children}
    </span>
  );
}

export default function ProviderSetupsPage() {
  const [scan, setScan] = useState(null);
  const [inventoryScan, setInventoryScan] = useState(null);
  const [inventoryScanning, setInventoryScanning] = useState(false);
  const [inventoryScanError, setInventoryScanError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [connectionTest, setConnectionTest] = useState(null);
  const [connectionTesting, setConnectionTesting] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [newApiKey, setNewApiKey] = useState("");
  const [newApiKeyModel, setNewApiKeyModel] = useState("gemini-3.5-flash-lite");
  const [setupInputs, setSetupInputs] = useState({});
  const [setupResults, setSetupResults] = useState({});
  const [setupScans, setSetupScans] = useState({});
  const [setupScanLoading, setSetupScanLoading] = useState({});
  const [setupTesting, setSetupTesting] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(setups.length / pageSize));
  const paginatedSetups = setups.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function getSetupIssues(setup) {
    if (!scan) return [];
    const issues = [];
    if (!scan.environment?.envFileFound) issues.push("Backend .env file was not found.");
    if (scan.environment?.apiKey !== "present") issues.push("GEMINI_API_KEY is missing or contains a placeholder. Secret value is not displayed.");
    if (scan.integration?.sdkDependency === "not_detected") issues.push("@google/genai SDK dependency was not detected.");
    const sourcePaths = setup.id === "google-gemini-chat"
      ? ["src/modules/ai/services/aiProviderOrchestrator.js", "testGemini.js"]
      : ["src/modules/ai/services/knowledgeEmbeddingService.js"];
    const sourceFiles = scan.integration?.sourceFiles || [];
    const missingFiles = sourcePaths.filter((file) => !sourceFiles.some((item) => item.file === file && item.detected));
    missingFiles.forEach((file) => issues.push("Required source file not detected: " + file));
    if (setup.id === "google-gemini-chat" && (!scan.environment?.model || scan.environment.model === "not_set")) {
      issues.push("GEMINI_MODEL is not configured.");
    }
    if (setup.id === "google-gemini-embeddings" && scan.environment?.embeddingEnabled !== true) {
      issues.push("Knowledge embeddings are disabled (KNOWLEDGE_EMBEDDINGS_ENABLED is not true).");
    }
    return issues;
  }

  async function runConnectionTest() {
    const approved = window.confirm("This sends a real request to Google Gemini using the configured API key to verify connectivity and retrieve model metadata. Continue?");
    if (!approved) return;
    setConnectionTesting(true);
    setConnectionError("");
    try {
      const result = await apiRequest("/admin/provider-setups/google-gemini/connection-test", { method: "POST" });
      setConnectionTest(result?.data || null);
      if (!result?.success) throw new Error(result?.message || "Gemini connection test failed.");
    } catch (error) {
      setConnectionTest({ runningStatus: "NOT_REACHABLE" });
      setConnectionError(error.message || "Gemini connection test failed.");
    } finally {
      setConnectionTesting(false);
    }
  }
  async function runNewKeyConnectionTest() {
    const apiKey = newApiKey.trim();
    if (!apiKey) { setConnectionError("Enter a new Gemini API key first."); return; }
    const approved = window.confirm("Send a real request to Google Gemini using this temporary key? The key will not be saved to the server or database.");
    if (!approved) return;
    setConnectionTesting(true);
    setConnectionError("");
    setConnectionTest(null);
    try {
      const result = await apiRequest("/admin/provider-setups/google-gemini/connection-test", {
        method: "POST",
        body: { apiKey, model: newApiKeyModel.trim() || undefined },
      });
      setConnectionTest(result?.data || null);
      if (!result?.success) throw new Error(result?.message || "Gemini connection test failed.");
    } catch (error) {
      setConnectionTest({ runningStatus: "NOT_REACHABLE" });
      setConnectionError(error.message || "Gemini connection test failed.");
    } finally {
      setNewApiKey("");
      setConnectionTesting(false);
    }
  }
  async function runIndividualSetupTest(setup) {
    const values = setupInputs[setup.id] || {};
    const apiKey = (values.apiKey || "").trim();
    const model = (values.model || "").trim();
    const isGemini = setup.id.startsWith("google-gemini-");
    const isEmbedding = setup.id === "google-gemini-embeddings";
    const endpoint = isGemini
      ? isEmbedding ? "/admin/provider-setups/google-gemini/embedding-test" : "/admin/provider-setups/google-gemini/connection-test"
      : `/admin/provider-setups/${setup.id}/connection-test`;
    if (!window.confirm(isEmbedding ? "Generate a real sample embedding with this setup and key?" : `Send a real short chat request to ${setup.name} using the selected model and key? This may consume provider quota.`)) return;
    setSetupTesting((current) => ({ ...current, [setup.id]: true }));
    setSetupResults((current) => ({ ...current, [setup.id]: null }));
    try {
      const body = {};
      if (apiKey) body.apiKey = apiKey;
      if (model) body.model = model;
      if (isEmbedding && values.dimensions) body.dimensions = Number(values.dimensions);
      const result = await apiRequest(endpoint, { method: "POST", body });
      if (!result?.success) throw new Error(result?.message || "Setup test failed.");
      setSetupResults((current) => ({ ...current, [setup.id]: { ...result.data, success: true, message: result.message } }));
    } catch (error) {
      const message = error.message || "Setup test failed.";
      const normalizedMessage = message.toLowerCase();
      const runningStatus =
        normalizedMessage.includes("model id") ? "MODEL_REQUIRED" :
        normalizedMessage.includes("not configured") ? "NOT_CONFIGURED" :
        normalizedMessage.includes("rejected") || normalizedMessage.includes("unauthorized") ? "AUTH_FAILED" :
        normalizedMessage.includes("model or endpoint") || normalizedMessage.includes("not found") ? "MODEL_OR_ENDPOINT_NOT_FOUND" :
        normalizedMessage.includes("rate limit") || normalizedMessage.includes("quota") ? "RATE_LIMITED" :
        normalizedMessage.includes("timed out") || normalizedMessage.includes("timeout") ? "TIMEOUT" :
        normalizedMessage.includes("unable to reach") || normalizedMessage.includes("failed to fetch") || normalizedMessage.includes("network") ? "NOT_REACHABLE" :
        "REQUEST_FAILED";
      setSetupResults((current) => ({ ...current, [setup.id]: { runningStatus, success: false, message } }));
    } finally {
      setSetupInputs((current) => ({ ...current, [setup.id]: { ...(current[setup.id] || {}), apiKey: "" } }));
      setSetupTesting((current) => ({ ...current, [setup.id]: false }));
    }
  }

  async function runIndividualSetupScan(setup) {
    const endpoint = setup.id.startsWith("google-gemini-") ? "/admin/provider-setups/google-gemini/scan" : `/admin/provider-setups/${setup.id}/scan`;
    setSetupScanLoading((current) => ({ ...current, [setup.id]: true }));
    try {
      const result = await apiRequest(endpoint, { method: "POST" });
      if (!result?.success || !result.data) throw new Error(result?.message || "Setup scan failed.");
      setSetupScans((current) => ({ ...current, [setup.id]: result.data }));
    } catch (error) {
      setSetupScans((current) => ({ ...current, [setup.id]: { error: error.message || "Unable to scan setup." } }));
    } finally {
      setSetupScanLoading((current) => ({ ...current, [setup.id]: false }));
    }
  }

  async function runAllProviderSetupsScan() {
    setInventoryScanning(true);
    setInventoryScanError("");
    try {
      const result = await apiRequest("/admin/provider-setups/scan-all", { method: "POST" });
      if (!result?.success || !result.data) throw new Error(result?.message || "Provider setup inventory scan failed.");
      setInventoryScan(result.data);
    } catch (error) {
      setInventoryScanError(error.message || "Unable to scan all provider setups.");
    } finally {
      setInventoryScanning(false);
    }
  }

  async function runSetupTest() {
    setScanning(true);
    setScanError("");
    try {
      const result = await apiRequest("/admin/provider-setups/google-gemini/scan", { method: "POST" });
      if (!result?.success || !result.data) throw new Error(result?.message || "Setup scan failed.");
      setScan(result.data);
    } catch (error) {
      setScanError(error.message || "Unable to run setup scan.");
    } finally {
      setScanning(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Provider Setups"
        description="Inspect setup status, review integration code and run read-only setup checks."
        actions={
          <a
            href="https://github.com/maheshkamble2001/universal-ai-assistant/tree/architecture-improvement/backend/src/modules/ai/provider-setups"
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
          >
            Setup folder
          </a>
        }
      />

      <div className="mb-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">All Provider Setups Inventory</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Scan active hosted setups. Admin-skipped providers and deferred System AI tools are listed without being scanned. Read-only checks only; no provider activation.
            </p>
          </div>
          <button type="button" onClick={runAllProviderSetupsScan} disabled={inventoryScanning} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {inventoryScanning ? "Scanning all providers..." : "Scan All Provider Setups"}
          </button>
        </div>
        {inventoryScanError && <p role="alert" className="mt-3 text-sm text-red-600">{inventoryScanError}</p>}
        {inventoryScan && (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {[
                ["Total", inventoryScan.summary?.total ?? 0],
                ["Scanned", inventoryScan.summary?.scanned ?? 0],
                ["Scan Failed", inventoryScan.summary?.failed ?? 0],
                ["Skipped", inventoryScan.summary?.skipped ?? 0],
                ["Deferred", inventoryScan.summary?.deferred ?? 0],
                ["Code Detected", inventoryScan.summary?.codeDetected ?? 0],
                ["Configured", inventoryScan.summary?.configured ?? 0],
                ["Live Tested", inventoryScan.summary?.connectionTested ?? 0],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
                </div>
              ))}
            </div>
            <div className="divide-y divide-border rounded-xl border border-border">
              {(inventoryScan.setups || []).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{item.provider} <span className="text-muted-foreground">· {item.purpose}</span></p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {(item.sourceFiles || []).filter((source) => source.detected).length}/{(item.sourceFiles || []).length} source files detected · {item.pricingClass}
                    </p>
                    {item.error && <p className="mt-1 text-xs text-red-600">{item.error}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Status tone={item.scanStatus === "SCAN_FAILED" ? "warning" : item.scanStatus === "SKIPPED_BY_ADMIN" || item.scanStatus === "DEFERRED_SYSTEM_AI_TESTING" ? "neutral" : "success"}>
                      {item.scanStatus === "SCAN_FAILED" ? "Scan failed" : item.scanStatus === "SKIPPED_BY_ADMIN" ? "Skipped by admin" : item.scanStatus === "DEFERRED_SYSTEM_AI_TESTING" ? "Deferred · System AI testing" : item.codeDetected ? "Code detected" : "Scanned · code not detected"}
                    </Status>
                    <Status tone={item.configured ? "success" : item.scanStatus === "SKIPPED_BY_ADMIN" || item.scanStatus === "DEFERRED_SYSTEM_AI_TESTING" ? "neutral" : "warning"}>{item.configured ? "Configuration present" : item.scanStatus === "SKIPPED_BY_ADMIN" ? "Not checked · skipped" : item.scanStatus === "DEFERRED_SYSTEM_AI_TESTING" ? "Not checked · deferred" : "Not configured / not verified"}</Status>
                    <Status tone="neutral">Live: {item.connectionTested ? "Tested" : "Not tested"}</Status>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Read-only scan · {inventoryScan.scannedAt ? new Date(inventoryScan.scannedAt).toLocaleString() : "—"} · Secret values are never displayed. Source detection is not a live connection test.
            </p>
          </div>
        )}
      </div>

      <div className="mb-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">Inventory summary</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Two Gemini integration entries detected in the repository. They belong to one provider.
            </p>
          </div>
          <Status tone="success">Source integration detected</Status>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={runSetupTest} disabled={scanning} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {scanning ? "Scanning..." : "Run Setup Status Test"}
          </button>
          <span className="text-xs text-muted-foreground">Local read-only scanner; no Gemini API request.</span>
        </div>
        {scanError && <p role="alert" className="mt-3 text-sm text-red-600">{scanError}</p>}
        {scan && <div className="mt-4 rounded-xl border border-border bg-muted/40 p-4">
          <h3 className="font-semibold text-foreground">Latest scan result</h3>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <p>Environment file: <strong>{scan.environment?.envFileFound ? "Found" : "Not found"}</strong></p>
            <p>API key: <strong>{scan.environment?.apiKey === "present" ? "Present (value hidden)" : "Missing / placeholder"}</strong></p>
            <p>Model: <strong>{scan.environment?.model || "Not set"}</strong></p>
            <p>SDK: <strong>{scan.integration?.sdkDependency || "Not detected"} {scan.integration?.sdkVersion || ""}</strong></p>
            <p>Code: <strong>{scan.status?.codeDetected ? "Detected" : "Not detected"}</strong></p>
            <p>Live connection: <strong>Not tested</strong></p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Scanned: {scan.scannedAt ? new Date(scan.scannedAt).toLocaleString() : "—"}. Secret values are never returned.</p>
        </div>}
      </div>

      <div className="mb-5 rounded-2xl border border-border bg-card p-4">
        <h2 className="font-semibold text-foreground">Test with a New API Key</h2>
        <p className="mt-1 text-sm text-muted-foreground">Enter a temporary Gemini key to test it without changing backend/.env or saving it in the database.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-foreground">New Gemini API Key
            <input type="password" autoComplete="off" value={newApiKey} onChange={(event) => setNewApiKey(event.target.value)} placeholder="Paste new API key" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm text-foreground">Model (optional)
            <input type="text" value={newApiKeyModel} onChange={(event) => setNewApiKeyModel(event.target.value)} placeholder="gemini-3.5-flash-lite" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={runNewKeyConnectionTest} disabled={connectionTesting || !newApiKey.trim()} className="rounded-lg border border-amber-500/40 px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50">
            {connectionTesting ? "Testing..." : "Test New API Key"}
          </button>
          <span className="text-xs text-muted-foreground">Key is cleared from this form after the test completes. Use HTTPS outside localhost.</span>
        </div>
      </div>
      {connectionTest && (
        <div className="mb-5 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-foreground">Live Provider Status — Google Gemini</h2>
            <Status tone={connectionTest.runningStatus === "RUNNING" ? "success" : "warning"}>{connectionTest.runningStatus === "RUNNING" ? "Running" : connectionTest.runningStatus || "Unknown"}</Status>
          </div>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <p>Provider version: <strong>{connectionTest.providerVersion || "Not reported by provider"}</strong></p>
            <p>Model: <strong>{connectionTest.model || "Not available"}</strong></p>
            <p>Display name: <strong>{connectionTest.displayName || "Not reported"}</strong></p>
            <p>Last live test: <strong>{connectionTest.testedAt ? new Date(connectionTest.testedAt).toLocaleString() : "Not completed"}</strong></p>
          </div>
          {connectionError && <p role="alert" className="mt-3 text-sm text-red-600">{connectionError}</p>}
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Showing {setups.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, setups.length)} of {setups.length} setups · 5 per page
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}
            className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40">
            Previous
          </button>
          <span className="min-w-20 text-center text-sm text-muted-foreground">Page {currentPage} of {totalPages}</span>
          <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage >= totalPages}
            className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40">
            Next
          </button>
        </div>
      </div>
      <div className="space-y-5">
        {paginatedSetups.map((setup, index) => (
          <section key={setup.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Setup {(currentPage - 1) * pageSize + index + 1} · {setup.purpose}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">{setup.name}</h2>
              </div>
              <Status tone="success">Code detected</Status>
            </div>

            {scan && (() => {
              const issues = getSetupIssues(setup);
              return issues.length > 0 ? (
                <div role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                  <div className="flex items-center gap-2 font-semibold text-red-700 dark:text-red-300">
                    <span aria-hidden="true">⚠</span>
                    Setup issues detected ({issues.length})
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-300">
                    {issues.map((issue) => <li key={issue}>{issue}</li>)}
                  </ul>
                </div>
              ) : (
                <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                  No setup configuration or source-file errors detected by the local scanner.
                </div>
              );
            })()}
            {connectionError && (
              <div role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700 dark:text-red-300">
                Live connection test failed: {connectionError}
              </div>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">SDK / Version</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{setup.sdk} · {setup.sdkVersion}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">API Version</p>
                <p className="mt-1 text-sm text-foreground">{setup.apiVersion}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Configuration</p>
                <div className="mt-1"><Status tone={scan?.status?.configured ? "success" : "warning"}>{scan?.status?.configured ? "Configured (key presence only)" : "Not verified"}</Status></div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Code Integration</p>
                <div className="mt-1"><Status tone={scan?.status?.codeDetected === false ? "warning" : "success"}>{scan?.status?.codeDetected === false ? "Not detected" : "Detected in repository"}</Status></div>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-muted-foreground">Testing</p>
                <p className="mt-1 text-sm text-foreground">{setup.testing}</p>
              </div>
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs font-medium text-muted-foreground">Required configuration keys (names only)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {setup.env.map((key) => (
                  <code key={key} className="rounded-md bg-muted px-2 py-1 text-xs text-foreground">{key}</code>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-muted-foreground">Related code</p>
              <ul className="mt-2 space-y-1">
                {setup.code.map((path) => (
                  <li key={path}>
                    <a
                      className="break-all text-sm text-primary underline-offset-4 hover:underline"
                      href={`https://github.com/maheshkamble2001/universal-ai-assistant/blob/architecture-improvement/${path}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {path}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h3 className="font-semibold text-foreground">Individual Setup Scan</h3><p className="mt-1 text-xs text-muted-foreground">Read-only source and configuration check. No provider API call.</p></div>
                <button type="button" onClick={() => runIndividualSetupScan(setup)} disabled={Boolean(setupScanLoading[setup.id])} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">{setupScanLoading[setup.id] ? "Scanning..." : "Scan This Setup"}</button>
              </div>
              {setupScans[setup.id] && <div className="mt-3 text-sm">
                {setupScans[setup.id].error ? <p role="alert" className="text-red-600">{setupScans[setup.id].error}</p> : <>
                  <div className="flex flex-wrap gap-2"><Status tone={setupScans[setup.id].status?.codeDetected ? "success" : "warning"}>{setupScans[setup.id].status?.codeDetected ? "Code detected" : "Code not detected"}</Status><Status tone="neutral">{setupScans[setup.id].environment?.apiKey === "present" ? "API key present" : setupScans[setup.id].status?.environmentKeyPresent ? "API key present" : "API key not detected"}</Status></div>
                  <p className="mt-2 text-xs text-muted-foreground">Scan completed {setupScans[setup.id].scannedAt ? new Date(setupScans[setup.id].scannedAt).toLocaleString() : ""}. Secret values are not displayed.</p>
                </>}
              </div>}
            </div>
            <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4">
              <h3 className="font-semibold text-foreground">Independent Setup Test</h3>
              <p className="mt-1 text-xs text-muted-foreground">Only this setup is tested. Other setup results remain unchanged.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm text-foreground">Temporary API Key
                  <input type="password" autoComplete="off" value={setupInputs[setup.id]?.apiKey || ""} onChange={(event) => setSetupInputs((current) => ({ ...current, [setup.id]: { ...(current[setup.id] || {}), apiKey: event.target.value } }))} placeholder="Optional temporary API key" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
                </label>
                <label className="text-sm text-foreground">{setup.id === "google-gemini-embeddings" ? "Embedding Model" : "Chat Model"}
                  <input type="text" value={setupInputs[setup.id]?.model ?? (setup.id === "google-gemini-chat" ? "gemini-3.5-flash-lite" : setup.id === "google-gemini-embeddings" ? "gemini-embedding-001" : "")} onChange={(event) => setSetupInputs((current) => ({ ...current, [setup.id]: { ...(current[setup.id] || {}), model: event.target.value } }))} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
                </label>
                {setup.id === "google-gemini-embeddings" && <label className="text-sm text-foreground">Output Dimensions
                  <input type="number" min="128" max="3072" value={setupInputs[setup.id]?.dimensions ?? 768} onChange={(event) => setSetupInputs((current) => ({ ...current, [setup.id]: { ...(current[setup.id] || {}), dimensions: event.target.value } }))} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
                </label>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => runIndividualSetupTest(setup)} disabled={Boolean(setupTesting[setup.id])} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{setupTesting[setup.id] ? "Testing this setup..." : "Test This Setup"}</button>
                <span className="text-xs text-muted-foreground">Blank key uses the backend environment configuration. Temporary key is cleared after testing.</span>
              </div>
              {setupResults[setup.id] && <div className="mt-3 rounded-lg border border-border bg-background p-3 text-sm">
                <div className="flex items-center justify-between gap-2"><strong>Test result</strong><Status tone={setupResults[setup.id].success ? "success" : "warning"}>{setupResults[setup.id].runningStatus}</Status></div>
                <p className="mt-2">{setupResults[setup.id].message}</p>
                {setup.id === "google-gemini-chat" && <p className="mt-1">Model: {setupResults[setup.id].model || "—"} · Provider version: {setupResults[setup.id].providerVersion || "Not reported"}</p>}
                {setup.id === "google-gemini-embeddings" && <p className="mt-1">Model: {setupResults[setup.id].model || "—"} · Dimensions: {setupResults[setup.id].dimensions || "—"} · Valid vector: {setupResults[setup.id].vectorValid ? "Yes" : "No"}</p>}
                {!setup.id.startsWith("google-gemini-") && <p className="mt-1">Model: {setupResults[setup.id].model || setupInputs[setup.id]?.model || "—"} · Chat response: {setupResults[setup.id].responseReceived ? "Received" : "Not verified"} · Key source: {setupResults[setup.id].keySource === "temporary_request" ? "Temporary key" : setupResults[setup.id].keySource === "backend_environment" ? "Backend environment" : "Not reported"}</p>}
                <p className="mt-1 text-xs text-muted-foreground">Last tested: {setupResults[setup.id].testedAt ? new Date(setupResults[setup.id].testedAt).toLocaleString() : "—"}</p>
              </div>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              <a href={`https://github.com/maheshkamble2001/universal-ai-assistant/blob/architecture-improvement/${setup.code[0]}`} target="_blank" rel="noreferrer" className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted">View Code</a>
              
              
              <a href={setup.url} target="_blank" rel="noreferrer" className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted">
                Official Docs
              </a>
              <a href="/admin/ai-providers" className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted">
                Configure Provider
              </a>
              <details className="group">
                <summary className="cursor-pointer list-none rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted">
                  Testing Instructions
                </summary>
                <div className="mt-3 w-full rounded-xl bg-muted/60 p-3 text-sm sm:min-w-[320px]">
                  <p className="font-medium text-foreground">Read-only local checks</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Use “Scan This Setup” for a read-only source/configuration check. Use “Test This Setup” for an explicitly confirmed live request to the selected provider and model. Live tests can consume provider quota; temporary keys are not saved and are cleared from the form after the request.
                  </p>
                </div>
              </details>
            </div>

          </section>
        ))}
      </div>
    </AdminPageContainer>
  );
}
