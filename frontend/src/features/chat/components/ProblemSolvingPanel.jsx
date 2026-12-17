import { useState } from "react";
import { secureApiRequest } from "../../../lib/secureTransport.js";

export default function ProblemSolvingPanel({ onClose, initialProblem = "" }) {
  const [problem, setProblem] = useState(initialProblem);
  const [goal, setGoal] = useState("");
  const [context, setContext] = useState("");
  const [constraints, setConstraints] = useState("");
  const [maxSolutions, setMaxSolutions] = useState(4);
  const [responseLanguage, setResponseLanguage] = useState("auto");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!problem.trim() || loading) return;
    setLoading(true); setError(""); setResult(null);
    try {
      const response = await secureApiRequest("/ai/problems/solve", {
        method: "POST",
        body: { problem: problem.trim(), goal: goal.trim(), context: context.trim(), constraints: constraints.split("\n").map((item) => item.trim()).filter(Boolean), maxSolutions: Number(maxSolutions), responseLanguage },
      });
      if (!response?.success || !response?.data?.result?.solutions) throw new Error(response?.message || "Problem solving failed.");
      setResult(response.data);
    } catch (requestError) {
      setError(requestError.message || "Unable to analyze this problem.");
    } finally { setLoading(false); }
  }

  return (
    <section className="mx-auto mb-3 w-full max-w-3xl rounded-2xl border border-emerald-700/50 bg-gray-950/95 p-4 text-gray-100 shadow-xl" aria-label="Aether problem solving">
      <div className="mb-3 flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-emerald-300">Solve a problem</h3><p className="mt-1 text-xs text-gray-400">Aether will analyze possible causes and compare solutions. Nothing is changed automatically.</p></div><button type="button" onClick={onClose} aria-label="Close problem solving" className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-800">×</button></div>
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea value={problem} onChange={(event) => setProblem(event.target.value)} maxLength={5000} rows={3} required placeholder="Describe the problem..." className="w-full rounded-xl border border-gray-700 bg-gray-900 px-3 py-3 text-sm outline-none focus:border-emerald-500" />
        <input value={goal} onChange={(event) => setGoal(event.target.value)} maxLength={2000} placeholder="Desired outcome (optional)" className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
        <textarea value={context} onChange={(event) => setContext(event.target.value)} maxLength={6000} rows={2} placeholder="What have you observed? Add logs or relevant context (optional)" className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
        <textarea value={constraints} onChange={(event) => setConstraints(event.target.value)} maxLength={3000} rows={2} placeholder="Constraints — one per line (optional)" className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
        <div className="flex flex-wrap items-center justify-between gap-2"><label className="flex items-center gap-2 text-xs text-gray-400">Solutions<select value={maxSolutions} onChange={(event) => setMaxSolutions(Number(event.target.value))} className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-100">{[2,3,4,6,8].map((n) => <option key={n} value={n}>{n} maximum</option>)}</select></label><label className="flex items-center gap-2 text-xs text-gray-400">Language<select value={responseLanguage} onChange={(event) => setResponseLanguage(event.target.value)} className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-100"><option value="auto">Auto</option><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select></label><button type="submit" disabled={loading || !problem.trim()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50">{loading ? "Analyzing..." : "Analyze problem"}</button></div>
      </form>
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>}
      {result?.result && <div className="mt-4 space-y-3"><p className="text-sm text-gray-200">{result.result.problemStatement}</p><div className="rounded-lg border border-gray-800 bg-gray-900/70 p-3"><h4 className="text-xs font-semibold text-gray-200">Possible root causes</h4>{result.result.rootCauses.map((cause, i) => <div key={i} className="mt-2"><p className="text-sm text-gray-300">{cause.cause} <span className="text-[10px] text-amber-300">{cause.kind} · {Math.round(cause.confidence * 100)}%</span></p><p className="text-xs text-gray-500">{cause.explanation}</p></div>)}</div>{result.result.solutions.map((solution) => <article key={solution.id} className="rounded-xl border border-gray-800 bg-gray-900/80 p-3"><div className="flex flex-wrap justify-between gap-2"><h4 className="text-sm font-semibold text-emerald-200">{solution.title}</h4><span className="text-[10px] text-gray-400">{solution.feasibility} feasibility · {solution.impact} impact</span></div><p className="mt-2 text-sm text-gray-300">{solution.description}</p><div className="mt-2 grid gap-2 sm:grid-cols-2 text-xs text-gray-400"><div><b>Benefits</b><ul className="list-disc pl-4">{solution.benefits.map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><b>Risks & trade-offs</b><ul className="list-disc pl-4">{[...solution.risks,...solution.tradeoffs].map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><b>Requirements</b><ul className="list-disc pl-4">{solution.requirements.map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><b>First steps</b><ul className="list-disc pl-4">{solution.firstSteps.map((x,i)=><li key={i}>{x}</li>)}</ul></div></div></article>)}{result.result.recommendation && <div className="rounded-lg border border-emerald-800/60 p-3"><h4 className="text-xs font-semibold text-emerald-300">Suggested option: {result.result.recommendation.solutionTitle}</h4><p className="mt-1 text-xs text-gray-300">{result.result.recommendation.rationale}</p></div>}<div className="text-xs text-gray-400"><b>Validation plan</b><ul className="list-disc pl-4">{result.result.validationPlan.map((x,i)=><li key={i}>{x}</li>)}</ul></div><p className="text-[11px] text-gray-500">This is an analysis only. Review and approve before taking action.</p></div>}
    </section>
  );
}
