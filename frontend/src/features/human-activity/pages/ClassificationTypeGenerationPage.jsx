import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";

export default function ClassificationTypeGenerationPage() {
  const navigate = useNavigate();
  const [count, setCount] = useState("20");
  const [instruction, setInstruction] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function generateTypes(event) {
    event.preventDefault();
    if (generating) return;
    setGenerating(true);
    setError("");
    setResult(null);
    try {
      const dimensionList = dimensions.split(",").map((item) => item.trim()).filter(Boolean);
      const response = await apiRequest("/classifications/types/generate", {
        method: "POST",
        body: { count: Number(count), instruction: instruction.trim(), dimensions: dimensionList, responseLanguage: "auto" },
      });
      if (!response?.success) throw new Error(response?.message || "Classification type generation failed.");
      setResult(response.data || {});
    } catch (requestError) {
      setError(requestError.message || "Classification type generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  const created = result?.created || result?.saved || result?.types || [];
  const skipped = result?.skipped || [];
  const createdCount = result?.createdCount ?? result?.savedCount ?? (Array.isArray(created) ? created.length : 0);
  const skippedCount = result?.skippedCount ?? (Array.isArray(skipped) ? skipped.length : 0);

  return (
    <AdminPageContainer>
      <PageHeader title="Classification Type Generation"
        description="Use Main AI to discover reusable classification type definitions. Generated types are saved as DRAFT and require activation before record generation."
        actions={<Link to="/admin/human-activity/classifications" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted">Manage Classification Data</Link>} />
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
      {generating && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <LoadingProgress label="Generating classification types with Main AI" estimateSeconds={30} />
        </div>
      )}
      <form onSubmit={generateTypes} className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div><h2 className="font-semibold text-foreground">Generate New Classification Types</h2><p className="mt-1 text-sm text-muted-foreground">AI checks existing type keys and skips duplicates. Invalid output is not saved.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-foreground">Number of types
            <input type="number" min="1" max="50" required value={count} onChange={(event) => setCount(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-foreground">Dimensions (optional, comma separated)
            <input value={dimensions} onChange={(event) => setDimensions(event.target.value)} maxLength={1000} placeholder="Professional, Personal, Business" className="w-full rounded-xl border border-border bg-background px-3 py-2.5" />
          </label>
        </div>
        <label className="block space-y-1.5 text-sm font-medium text-foreground">Generation instruction (optional)
          <textarea rows={4} maxLength={4000} value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="Describe the activity domain or types you want Main AI to discover..." className="w-full rounded-xl border border-border bg-background px-3 py-3" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-xs text-muted-foreground">Types are generated as DRAFT. Review and activate them from Classification Management. Existing definitions and records are not overwritten.</p>
          <button type="submit" disabled={generating || Number(count) < 1 || Number(count) > 50} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{generating ? "Generating Types..." : "✦ Generate Classification Types"}</button>
        </div>
      </form>
      {result && <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-foreground">Generation Result</h2><p className="text-sm text-muted-foreground">Generated definitions are stored as drafts.</p></div><span className="rounded-lg bg-muted px-3 py-1.5 text-xs font-medium">{createdCount} saved · {skippedCount} skipped</span></div>
        {Array.isArray(created) && created.length > 0 ? <div className="divide-y divide-border rounded-xl border border-border">{created.map((item, index) => <div key={item.id || item.type_key || index} className="p-3"><p className="text-sm font-semibold text-foreground">{item.display_name || item.name || item.type_key || "Classification type"}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.type_key || ""} {item.dimension_name ? "· " + item.dimension_name : ""} · DRAFT</p>{item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}</div>)}</div> : <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">Generation completed. {createdCount} type(s) saved.</p>}
        {Array.isArray(skipped) && skipped.length > 0 && <div className="rounded-xl bg-muted/50 p-3 text-sm"><strong>Skipped items</strong><ul className="mt-2 list-disc pl-5">{skipped.map((item, index) => <li key={index}>{typeof item === "string" ? item : item.display_name || item.type_key || item.reason || "Duplicate or invalid item"}</li>)}</ul></div>}
        <button type="button" onClick={() => navigate("/admin/human-activity/classifications")} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Open Classification Management</button>
      </section>}
    </AdminPageContainer>
  );
}
