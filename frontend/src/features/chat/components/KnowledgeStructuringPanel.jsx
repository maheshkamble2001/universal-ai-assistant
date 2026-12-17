import { useState } from "react";
import { secureApiRequest } from "../../../lib/secureTransport.js";

const EMPTY_RESULT = null;

export default function KnowledgeStructuringPanel({ onClose, sources = [] }) {
  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState("TEXT");
  const [sourceText, setSourceText] = useState("");
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [responseLanguage, setResponseLanguage] = useState("auto");
  const [result, setResult] = useState(EMPTY_RESULT);
  const [loading, setLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftMessage, setDraftMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!sourceText.trim() || loading) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await secureApiRequest("/ai/knowledge/structure", {
        method: "POST",
        body: { title, sourceType, sourceText, responseLanguage }
      });
      if (!response?.success || !response?.data?.structured) throw new Error(response?.message || "Knowledge structuring failed.");
      setResult(response.data);
    } catch (requestError) {
      setError(requestError.message || "Unable to structure this source.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto mb-3 w-full max-w-3xl rounded-2xl border border-emerald-700/50 bg-gray-950/95 p-4 text-gray-100 shadow-xl" aria-label="Knowledge structuring">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-emerald-300">Structure knowledge</h3>
          <p className="mt-1 text-xs text-gray-400">Extract evidence-linked facts, concepts and relationships from text. Nothing is saved automatically.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-800 hover:text-white" aria-label="Close knowledge structuring">×</button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
        {sources.length > 0 && <label className="block text-xs text-gray-400">Use extracted Chat attachment
          <select value={selectedSourceId} onChange={(event) => { const source = sources.find((item) => item.id === event.target.value); setSelectedSourceId(event.target.value); if (source) { setTitle(source.title); setSourceType(source.sourceType); setSourceText(source.sourceText); setResult(null); } }} className="mt-1 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-100">
            <option value="">Paste text manually</option>
            {sources.map((source) => <option key={source.id} value={source.id} disabled={!source.supported}>{source.title} · {source.characterCount.toLocaleString()} chars{source.supported ? "" : " · exceeds limit"}</option>)}
          </select>
        </label>}
        <div className="grid gap-2 sm:grid-cols-3">
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={240} placeholder="Source title (optional)" className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500 sm:col-span-2" />
          <select value={sourceType} onChange={(event) => setSourceType(event.target.value)} className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm">
            <option value="TEXT">Text</option>
            <option value="DOCUMENT">Document text</option>
            <option value="WEBPAGE">Webpage text</option>
            <option value="EMAIL">Email</option>
            <option value="CODE">Code / technical notes</option>
            <option value="TRANSCRIPT">Transcript</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <textarea value={sourceText} onChange={(event) => setSourceText(event.target.value)} maxLength={60000} rows={7} placeholder="Paste source text here..." className="w-full resize-y rounded-xl border border-gray-700 bg-gray-900 px-3 py-3 text-sm leading-6 outline-none focus:border-emerald-500" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs text-gray-400">Output language
            <select value={responseLanguage} onChange={(event) => setResponseLanguage(event.target.value)} className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-100">
              <option value="auto">Auto</option><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option>
            </select>
          </label>
          <span className="text-xs text-gray-500">{sourceText.length.toLocaleString()} / 60,000</span>
          <button type="submit" disabled={loading || !sourceText.trim() || sourceText.length > 60000} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50">
            {loading ? "Structuring..." : "Analyze source"}
          </button>
        </div>
      </form>
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>}
      {result && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={async () => {
            if (savingDraft || !result?.structured) return;
            setSavingDraft(true); setDraftMessage("");
            try {
              const response = await secureApiRequest("/ai/knowledge/drafts", { method: "POST", body: { structuredResult: result, sourceText } });
              if (!response?.success) throw new Error(response?.message || "Unable to submit knowledge for review.");
              setDraftMessage("Submitted to Admin Approval Center for review. Original source text was not saved.");
            } catch (error) { setDraftMessage(error.message || "Unable to submit knowledge for review."); }
            finally { setSavingDraft(false); }
          }} disabled={savingDraft} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50">
            {savingDraft ? "Submitting..." : "Save draft for Admin review"}
          </button>
          {draftMessage && <p role="status" className="text-xs text-gray-300">{draftMessage}</p>}
        </div>
      )}
      {result && (
        <div className="mt-4 space-y-3 border-t border-gray-800 pt-4">
          <div>
            <h4 className="text-sm font-semibold text-white">Summary</h4>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-300">{result.summary}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {[["Facts", result.facts], ["Concepts", result.concepts], ["Entities", result.entities], ["Relationships", result.relationships], ["Action items", result.actionItems], ["Open questions", result.openQuestions]].map(([label, items]) => (
              <div key={label} className="rounded-lg border border-gray-800 bg-gray-900/70 p-3">
                <div className="mb-2 flex items-center justify-between"><h4 className="text-xs font-semibold text-emerald-300">{label}</h4><span className="text-[11px] text-gray-500">{items?.length || 0}</span></div>
                {items?.length ? <ul className="space-y-2">{items.map((item, index) => {
                  const main = typeof item === "string" ? item : item.statement || item.name || item.action || [item.subject, item.predicate, item.object].filter(Boolean).join(" ");
                  return <li key={index} className="text-xs text-gray-200"><p>{main}</p>{item.evidence && <p className="mt-1 border-l-2 border-emerald-700 pl-2 text-[11px] text-gray-500">“{item.evidence}”</p>}</li>;
                })}</ul> : <p className="text-xs text-gray-500">No supported items found.</p>}
              </div>
            ))}
          </div>
          <p className="rounded-lg bg-amber-950/30 px-3 py-2 text-xs text-amber-200/80">{draftMessage.startsWith("Submitted to Admin") ? "Submitted for Admin review. It is not yet approved, saved to the Knowledge Base or published." : "Preview only — this knowledge has not been saved, indexed or published."}</p>
        </div>
      )}
    </section>
  );
}
