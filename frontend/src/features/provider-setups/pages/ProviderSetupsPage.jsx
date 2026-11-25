import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const setups = [
  {
    id: "google-gemini-chat",
    name: "Google Gemini",
    purpose: "Chat Generation",
    sdk: "@google/genai",
    sdkVersion: "2.31.0",
    apiVersion: "Not pinned in repository",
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
];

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
  return (
    <AdminPageContainer>
      <PageHeader
        title="Provider Setups"
        description="Read-only inventory of provider integrations, versions, configuration requirements and test evidence."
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
            <h2 className="font-semibold text-foreground">Inventory summary</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Two Gemini integration entries detected in the repository. They belong to one provider.
            </p>
          </div>
          <Status tone="success">Source integration detected</Status>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          This page does not read local .env files or database secrets. Configuration and live connectivity must be verified separately.
        </p>
      </div>

      <div className="space-y-5">
        {setups.map((setup, index) => (
          <section key={setup.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Setup {index + 1} · {setup.purpose}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">{setup.name}</h2>
              </div>
              <Status tone="success">Code detected</Status>
            </div>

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
                <div className="mt-1"><Status>Not verified</Status></div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Code Integration</p>
                <div className="mt-1"><Status tone="success">Detected</Status></div>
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

            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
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
                  <code className="mt-2 block break-all text-xs">
                    node --test src/modules/ai/provider-setups/google-gemini/scanGeminiSetup.test.js
                  </code>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Run from the backend folder. This runs scanner tests only; it does not call Gemini or verify the API key.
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
