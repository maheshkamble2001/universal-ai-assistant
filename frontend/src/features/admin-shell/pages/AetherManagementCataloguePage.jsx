import { useMemo, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const GROUPS = [
  {
    id: "intelligence", title: "AI & Intelligence Management", description: "AI providers, models, capabilities and reusable intelligence resources.",
    items: [
      ["AI Provider Management","Maintain provider identity, integration type and availability.","Anthropic · Google Gemini · Groq · NVIDIA","/admin/provider-management"],
      ["AI Model Management","Catalogue model IDs, versions, context limits and supported capabilities.","Claude Haiku 5.5 · Gemini 3.6 Flash · GPT OSS 120B","/admin/provider-management/models"],
      ["AI Capability Management","Describe what each configured model can and cannot do.","Text generation · Image understanding · Embeddings"],
      ["AI Utilities Management","Catalogue reusable task utilities, IDs, execution methods and source files.","summarize · code_review · audio-transcription"],
      ["AI Functionality Management","Group user-facing AI abilities by purpose and expected outcome.","Writing · Analysis · Extraction · Planning"],
      ["AI Tools Management","List tools that an AI task may call, with input and output contracts.","Web search · Calculator · File reader"],
      ["AI Prompt Management","Maintain system instructions, task prompts and reusable templates.","System instruction · Summarization prompt · Code review prompt"],
      ["AI Processing Management","Describe input normalization, adaptation, output normalization and delivery stages.","Normalize input · Adapt request · Normalize output"],
      ["AI Compatibility Management","Map model, capability, utility and format compatibility with limitations.","Claude + PDF input · Gemini + embeddings"],
    ],
  },
  {
    id: "execution", title: "AI Execution Management", description: "How Aether plans, assigns, executes and evaluates work.",
    items: [
      ["AI Task Management","Catalogue task types, required inputs, expected outputs and completion criteria.","Summarize document · Generate code · Analyze data","/admin/human-activity/tasks"],
      ["AI Workflow Management","Describe ordered stages, decisions, dependencies and exception paths.","Input → Plan → Execute → Validate","/admin/workflow-management"],
      ["AI Resource Assignment Management","Specify which providers, models, utilities and tools are assigned to each task.","Task: Summarize · Model: Claude Haiku"],
      ["AI Execution Management","Describe execution modes, lifecycle states, retry rules and hand-offs.","Queued · Running · Completed · Failed"],
      ["AI Execution History","Catalogue execution records and the fields an execution history should show.","Task ID · Model · Started · Duration · Result"],
      ["AI Evaluation Management","Define quality dimensions and evaluation criteria for generated results.","Accuracy · Relevance · Completeness · Readability"],
      ["AI Error & Recovery Management","Document error classes, safe retry policy and recovery actions.","Rate limit · Timeout · Invalid input"],
    ],
  },
  {
    id: "io", title: "AI Input & Output Processing Management", description: "Formats, file operations, transformations and multimodal data paths.",
    items: [
      ["AI Input & Output Management","Master catalogue of supported input and output types, utilities, files and compatibility.","Text · Image · Audio · Video · PDF · JSON","/admin/ai-io-management"],
      ["Input Format Management","Catalogue accepted input formats, MIME types, limits and validation rules.","text/plain · image/png · application/pdf"],
      ["Output Format Management","Catalogue generated output formats and delivery requirements.","text · JSON · PDF · CSV"],
      ["File Processing Management","Describe read, parse, extract, create, edit, convert and preview operations.","PDF text extraction · CSV creation"],
      ["Data Processing Management","Describe structured data validation, transformation and serialization.","JSON validation · Table transformation"],
      ["Multimodal Processing Management","Describe combinations of modalities and the processing required.","Text + Image · Audio + Transcript"],
      ["Conversion Management","Map source and destination formats and required conversion utilities.","DOCX → PDF · CSV → JSON"],
      ["Validation Management","Catalogue schema, format, size and content validation rules.","JSON schema · File size · Required fields"],
    ],
  },
  {
    id: "resources", title: "Aether Resource & Infrastructure Management", description: "Available resources, collection requests, setup and infrastructure references.",
    items: [
      ["Resource Collection Management","Catalogue missing-resource requests and Admin collection actions.","Provider request · Model request · Utility request","/admin/human-activity/resource-collection"],
      ["Resource Registry Management","Maintain a static inventory of known resources and their reference details.","Models · Utilities · Tools · Libraries"],
      ["Integration & Setup Management","Document SDKs, setup files, environment requirements and integration steps.","Provider SDK · Setup module · Environment variable"],
      ["Storage Management","Describe storage locations, file classes, limits and lifecycle expectations.","User attachments · Generated files"],
      ["API & Connection Management","Catalogue external APIs, connection types and expected authentication methods.","Provider API · REST endpoint"],
      ["Security Management","Describe access boundaries, secret handling and safe-use requirements.","Credential reference · Permission policy"],
    ],
  },
  {
    id: "evolution", title: "AI Evolution & Knowledge Management", description: "Knowledge, abilities, learning, improvement and controlled evolution.",
    items: [
      ["AI Knowledge Management","Catalogue knowledge collections, references and provenance.","Technical knowledge · Project knowledge"],
      ["AI Learning Management","Describe learning inputs, review steps and learning outcomes.","Reviewed examples · Evaluation feedback"],
      ["AI Ability Management","Catalogue Aether abilities and the resources each ability needs.","Document understanding · Planning"],
      ["AI Evolution Management","Describe proposed ability changes and controlled evolution stages.","Proposal · Review · Manual approval"],
      ["AI Improvement Management","Catalogue improvement opportunities and measurable quality goals.","Reduce errors · Improve response clarity"],
      ["AI Version Management","Track conceptual versions of prompts, ability definitions and capability mappings.","Ability v1 · Prompt v2"],
      ["AI Audit & Activity Management","Describe AI action records, decisions and change traceability.","Action · Actor · Timestamp · Outcome"],
    ],
  },
];

const SAMPLE_FIELDS = ["Name / ID","Description","Category / Type","Required inputs","Expected outputs","Related provider / model","Utilities / tools","Setup & source files","Compatibility / limitations","Status / notes"];

export default function AetherManagementCataloguePage() {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const groups = useMemo(() => GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => (item.join(" ") + " " + group.title).toLowerCase().includes(query.toLowerCase())),
  })).filter((group) => (activeGroup === "all" || group.id === activeGroup) && group.items.length), [query, activeGroup]);
  const total = GROUPS.reduce((sum, group) => sum + group.items.length, 0);

  return <AdminPageContainer>
    <PageHeader title="Aether Management Catalogue" description="Central hard-coded catalogue of the management areas planned for Aether. Reference data only; no API, database, provider execution or configuration changes." />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Management areas</p><p className="mt-1 text-2xl font-semibold">{total}</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Management groups</p><p className="mt-1 text-2xl font-semibold">{GROUPS.length}</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Data source</p><p className="mt-1 text-lg font-semibold">Hard-coded</p></div>
      <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Backend / Database</p><p className="mt-1 text-lg font-semibold">Not connected</p></div>
    </div>
    <div className="flex flex-col gap-2 sm:flex-row">
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search managements, descriptions or examples…" className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
      <select value={activeGroup} onChange={(event) => setActiveGroup(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
        <option value="all">All groups</option>
        {GROUPS.map((group) => <option key={group.id} value={group.id}>{group.title}</option>)}
      </select>
    </div>
    <div className="space-y-5">
      {groups.map((group) => <section key={group.id} className="space-y-3">
        <div><h2 className="text-base font-semibold">{group.title}</h2><p className="mt-1 text-sm text-muted-foreground">{group.description}</p></div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {group.items.map((item) => {
            const key = group.id + ":" + item[0];
            const isOpen = expanded === key;
            return <article key={key} className="rounded-xl border border-border bg-card">
              <button type="button" onClick={() => setExpanded(isOpen ? null : key)} aria-expanded={isOpen} className="w-full p-4 text-left">
                <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{item[0]}</h3><span className="shrink-0 text-xs text-primary">{isOpen ? "Hide −" : "Details +"}</span></div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{item[1]}</p>
                <p className="mt-3 text-[11px] text-muted-foreground">Examples: {item[2]}</p>
                <div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full border border-border px-2 py-1 text-[10px]">Hard-coded reference</span>{item[3] && <span className="rounded-full border border-border px-2 py-1 text-[10px]">Existing page</span>}</div>
              </button>
              {isOpen && <div className="border-t border-border p-4">
                <h4 className="text-xs font-semibold">Suggested catalogue fields</h4>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">{SAMPLE_FIELDS.map((field) => <li key={field} className="text-xs text-muted-foreground">• {field}</li>)}</ul>
                <div className="mt-3 rounded-lg bg-muted/40 p-3"><p className="text-xs font-semibold">Static example record</p><p className="mt-1 text-xs text-muted-foreground">{item[2]}</p><p className="mt-1 text-xs text-muted-foreground">This is illustrative reference data, not a live resource or verified execution result.</p></div>
                {item[3] && <a href={item[3]} className="mt-3 inline-flex text-xs font-medium text-primary underline underline-offset-4">Open existing management page</a>}
              </div>}
            </article>;
          })}
        </div>
      </section>)}
      {!groups.length && <p className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">No matching managements.</p>}
    </div>
    <p className="text-xs text-muted-foreground">All catalogue entries are static frontend definitions. Adding an entry here does not create a working provider integration, task executor, API, database table or operational workflow.</p>
  </AdminPageContainer>;
}
