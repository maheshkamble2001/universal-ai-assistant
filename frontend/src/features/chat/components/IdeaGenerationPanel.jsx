import { useState } from "react";
import { secureApiRequest } from "../../../lib/secureTransport.js";

export default function IdeaGenerationPanel({ onClose, initialPrompt = "" }) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [goal, setGoal] = useState("");
  const [context, setContext] = useState("");
  const [constraints, setConstraints] = useState("");
  const [maxIdeas, setMaxIdeas] = useState(5);
  const [responseLanguage, setResponseLanguage] = useState("auto");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await secureApiRequest("/ai/ideas/generate", {
        method: "POST",
        body: {
          prompt: prompt.trim(),
          goal: goal.trim(),
          context: context.trim(),
          constraints: constraints.split("\n").map((item) => item.trim()).filter(Boolean),
          maxIdeas: Number(maxIdeas),
          responseLanguage,
        },
      });
      if (!response?.success || !response?.data?.result?.ideas) {
        throw new Error(response?.message || "Idea generation failed.");
      }
      setResult(response.data);
    } catch (requestError) {
      setError(requestError.message || "Unable to generate ideas.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto mb-3 w-full max-w-3xl rounded-2xl border border-emerald-700/50 bg-gray-950/95 p-4 text-gray-100 shadow-xl" aria-label="Aether idea generation">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-emerald-300">Generate ideas</h3>
          <p className="mt-1 text-xs text-gray-400">Aether will compare possible ideas. Nothing is saved, approved or executed automatically.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-800 hover:text-white" aria-label="Close idea generation">×</button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={5000} rows={3} required placeholder="Describe the problem or what you want ideas for..." className="w-full rounded-xl border border-gray-700 bg-gray-900 px-3 py-3 text-sm leading-6 outline-none focus:border-emerald-500" />
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={goal} onChange={(event) => setGoal(event.target.value)} maxLength={2000} placeholder="Goal (optional)" className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
          <select value={maxIdeas} onChange={(event) => setMaxIdeas(Number(event.target.value))} className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm">
            {[3, 5, 8, 10, 12].map((count) => <option key={count} value={count}>{count} ideas maximum</option>)}
          </select>
        </div>
        <textarea value={context} onChange={(event) => setContext(event.target.value)} maxLength={6000} rows={2} placeholder="Additional context (optional)" className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
        <textarea value={constraints} onChange={(event) => setConstraints(event.target.value)} maxLength={3000} rows={2} placeholder="Constraints — one per line (optional)" className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs text-gray-400">Output language
            <select value={responseLanguage} onChange={(event) => setResponseLanguage(event.target.value)} className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-100">
              <option value="auto">Auto</option><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option>
            </select>
          </label>
          <button type="submit" disabled={loading || !prompt.trim()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50">
            {loading ? "Generating..." : "Generate ideas"}
          </button>
        </div>
      </form>
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>}
      {result?.result && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-gray-300">{result.result.summary}</p>
          {result.result.ideas.map((idea) => (
            <article key={idea.id} className="rounded-xl border border-gray-800 bg-gray-900/80 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="text-sm font-semibold text-emerald-200">{idea.title}</h4>
                <span className="rounded-md bg-gray-800 px-2 py-1 text-[10px] text-gray-300">{idea.feasibility} feasibility · {idea.novelty.toLowerCase()}</span>
              </div>
              <p className="mt-2 text-sm text-gray-300">{idea.description}</p>
              <p className="mt-2 text-xs text-gray-400">{idea.rationale}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold text-gray-300">Benefits</p><ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-gray-400">{idea.benefits.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
                <div><p className="text-xs font-semibold text-gray-300">Requirements</p><ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-gray-400">{idea.requirements.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
                <div><p className="text-xs font-semibold text-gray-300">Risks</p><ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-gray-400">{idea.risks.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
                <div><p className="text-xs font-semibold text-gray-300">Next steps</p><ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-gray-400">{idea.nextSteps.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
              </div>
              {idea.assumptions.length > 0 && <p className="mt-2 text-[11px] text-amber-300/80">Assumptions: {idea.assumptions.join(" · ")}</p>}
            </article>
          ))}
          {result.result.comparisonNotes.length > 0 && <p className="text-xs text-gray-400">Comparison: {result.result.comparisonNotes.join(" ")}</p>}
          <p className="text-[11px] text-gray-500">Ideas are suggestions only. Review and decide before acting on any of them.</p>
        </div>
      )}
    </section>
  );
}
