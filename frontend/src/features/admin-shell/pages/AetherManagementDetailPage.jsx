import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { AETHER_MANAGEMENTS, AETHER_MANAGEMENT_RELATIONSHIPS, AETHER_RECORD_FLOWS, getAetherManagement } from "../data/aetherManagementData";


const RESOURCE_GROUPS = [
  ["functionality", "Related Functionalities"],
];

const FUNCTIONALITY_IDS_BY_TASK_CATEGORY = {
  communication: ["FUNCTIONALITY-018", "FUNCTIONALITY-039", "FUNCTIONALITY-042"],
  analysis: ["FUNCTIONALITY-013", "FUNCTIONALITY-014", "FUNCTIONALITY-015", "FUNCTIONALITY-007"],
  extraction: ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-018"],
  classification: ["FUNCTIONALITY-015", "FUNCTIONALITY-018", "FUNCTIONALITY-007"],
  language: ["FUNCTIONALITY-018", "FUNCTIONALITY-011"],
  writing: ["FUNCTIONALITY-018", "FUNCTIONALITY-012", "FUNCTIONALITY-008"],
  ideation: ["FUNCTIONALITY-012", "FUNCTIONALITY-013", "FUNCTIONALITY-015"],
  planning: ["FUNCTIONALITY-016", "FUNCTIONALITY-017", "FUNCTIONALITY-003", "FUNCTIONALITY-004"],
  reasoning: ["FUNCTIONALITY-013", "FUNCTIONALITY-015", "FUNCTIONALITY-014"],
  software: ["FUNCTIONALITY-013", "FUNCTIONALITY-015", "FUNCTIONALITY-019", "FUNCTIONALITY-033", "FUNCTIONALITY-034"],
  multimodal: ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-018"],
  documents: ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-018", "FUNCTIONALITY-008"],
  data: ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-015", "FUNCTIONALITY-007"],
  tools: ["FUNCTIONALITY-019", "FUNCTIONALITY-005", "FUNCTIONALITY-010"],
  productivity: ["FUNCTIONALITY-018", "FUNCTIONALITY-016", "FUNCTIONALITY-017"],
  documentation: ["FUNCTIONALITY-018", "FUNCTIONALITY-016", "FUNCTIONALITY-008"],
  decision: ["FUNCTIONALITY-015", "FUNCTIONALITY-013", "FUNCTIONALITY-016"],
  risk: ["FUNCTIONALITY-015", "FUNCTIONALITY-005", "FUNCTIONALITY-007"],
  research: ["FUNCTIONALITY-014", "FUNCTIONALITY-011", "FUNCTIONALITY-013"],
  learning: ["FUNCTIONALITY-011", "FUNCTIONALITY-016", "FUNCTIONALITY-017"],
  strategy: ["FUNCTIONALITY-015", "FUNCTIONALITY-016", "FUNCTIONALITY-013"],
  workflow: ["FUNCTIONALITY-016", "FUNCTIONALITY-019", "FUNCTIONALITY-023", "FUNCTIONALITY-029"],
  knowledge: ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-043"],
  orchestration: ["FUNCTIONALITY-021", "FUNCTIONALITY-022", "FUNCTIONALITY-023", "FUNCTIONALITY-024", "FUNCTIONALITY-029", "FUNCTIONALITY-030"],
  robotics: ["FUNCTIONALITY-013", "FUNCTIONALITY-014", "FUNCTIONALITY-016", "FUNCTIONALITY-019"],
  audio: ["FUNCTIONALITY-018", "FUNCTIONALITY-014"],
  embeddings: ["FUNCTIONALITY-011", "FUNCTIONALITY-014"],
  safety: ["FUNCTIONALITY-015", "FUNCTIONALITY-007", "FUNCTIONALITY-025"],
  security: ["FUNCTIONALITY-015", "FUNCTIONALITY-005", "FUNCTIONALITY-007"],
};

const FUNCTIONALITY_IDS_BY_TASK_KEY = {
  summarize: ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-018", "FUNCTIONALITY-008"],
  translate: ["FUNCTIONALITY-018", "FUNCTIONALITY-011"],
  "generate-code": ["FUNCTIONALITY-013", "FUNCTIONALITY-019", "FUNCTIONALITY-030"],
  "review-code": ["FUNCTIONALITY-015", "FUNCTIONALITY-033", "FUNCTIONALITY-007"],
  "debug-code": ["FUNCTIONALITY-013", "FUNCTIONALITY-015", "FUNCTIONALITY-026"],
  "understand-images": ["FUNCTIONALITY-011", "FUNCTIONALITY-014"],
  "analyze-pdf": ["FUNCTIONALITY-011", "FUNCTIONALITY-014", "FUNCTIONALITY-008"],
  "audio-transcription": ["FUNCTIONALITY-018", "FUNCTIONALITY-014"],
  "audio-translation": ["FUNCTIONALITY-018", "FUNCTIONALITY-014"],
  "generate-speech": ["FUNCTIONALITY-018", "FUNCTIONALITY-008"],
  "create-text-embedding": ["FUNCTIONALITY-011", "FUNCTIONALITY-014"],
  "create-multimodal-embedding": ["FUNCTIONALITY-011", "FUNCTIONALITY-014"],
  "content-safety-review": ["FUNCTIONALITY-015", "FUNCTIONALITY-007", "FUNCTIONALITY-025"],
  "prompt-injection-review": ["FUNCTIONALITY-015", "FUNCTIONALITY-005", "FUNCTIONALITY-007"],
};

const PROVIDER_RECORD_IDS = {
  anthropic: "PROVIDER-001",
  "google-gemini": "PROVIDER-002",
  groq: "PROVIDER-003",
  "nvidia-nim": "PROVIDER-004",
  deepseek: "PROVIDER-005",
  openai: "PROVIDER-006",
};

function TaskResourceSelection({ task }) {
  const getRecords = (id) => AETHER_MANAGEMENTS.find((item) => item.id === id)?.records || [];
  const providerRecords = getRecords("provider");
  const modelRecords = getRecords("model");
  const functionalityRecords = getRecords("functionality");
  const resourceCatalogues = [
    ["utilities", "Utilities"],
    ["tools", "Tools"],
    ["prompts", "Prompts"],
    ["processing", "Processing"],
    ["compatibility", "Compatibility"],
    ["input-formats", "Input formats"],
    ["output-formats", "Output formats"],
    ["capability", "Capabilities"],
  ];

  const taskProviderIds = [...new Set((task.modelRefs || []).map((ref) => PROVIDER_RECORD_IDS[ref.providerId]).filter(Boolean))];
  const taskModelIds = [...new Set((task.modelRefs || []).map((ref) => modelRecords.find((model) => model.name === ref.modelName)?.id).filter(Boolean))];
  const providerOptions = providerRecords;
  const mappedFunctionalityIds = FUNCTIONALITY_IDS_BY_TASK_KEY[task.taskKey] || FUNCTIONALITY_IDS_BY_TASK_CATEGORY[task.category] || [];
  const selectableFunctionalities = functionalityRecords.filter((item) => mappedFunctionalityIds.includes(item.id));

  const [configuration, setConfiguration] = useState(() => {
    const providerState = Object.fromEntries(taskProviderIds.map((id) => {
      const index = taskProviderIds.indexOf(id);
      return [id, { status: index === 0 ? "DEFAULT" : "UNSELECTED", priority: index + 1 }];
    }));
    const modelState = Object.fromEntries(taskModelIds.map((id, index) => [
      id, { status: index === 0 ? "DEFAULT" : "UNSELECTED", priority: index + 1 },
    ]));
    const functionalityState = Object.fromEntries(selectableFunctionalities.map((item, index) => [
      item.id, { status: index === 0 ? "DEFAULT" : "UNSELECTED", priority: index + 1 },
    ]));
    return { providers: providerState, models: modelState, functionality: functionalityState };
  });

  const updateSelection = (group, optionId, status) => setConfiguration((current) => {
    const nextGroup = { ...current[group] };
    if (status === "DEFAULT") {
      Object.keys(nextGroup).forEach((id) => {
        nextGroup[id] = { ...nextGroup[id], status: id === optionId ? "DEFAULT" : nextGroup[id].status === "DEFAULT" ? "UNSELECTED" : nextGroup[id].status };
      });
    }
    nextGroup[optionId] = { ...nextGroup[optionId], status };
    return { ...current, [group]: nextGroup };
  });

  const updatePriority = (group, optionId, priority) => setConfiguration((current) => ({
    ...current,
    [group]: {
      ...current[group],
      [optionId]: { ...current[group][optionId], priority: Math.max(2, Number(priority) || 2) },
    },
  }));

  const renderSelector = (group, label, option) => {
    const selection = configuration[group]?.[option.id];
    if (!selection) return null;
    return <div key={option.id} className="flex flex-wrap items-center gap-2 text-xs">
      <span className="min-w-0 flex-1">{option.name}</span>
      <select aria-label={label + " selection for " + option.name} className="rounded-md border border-border bg-background px-2 py-1" value={selection.status} onChange={(event) => updateSelection(group, option.id, event.target.value)}>
        <option value="DEFAULT">Default</option><option value="PRIORITY">Selected / Priority</option><option value="UNSELECTED">Unselected</option>
      </select>
      {selection.status === "PRIORITY" && <input aria-label={"Priority for " + option.name} type="number" min="2" value={selection.priority} onChange={(event) => updatePriority(group, option.id, event.target.value)} className="w-16 rounded-md border border-border bg-background px-2 py-1" />}
    </div>;
  };

  const renderViewOnlyRecord = (record, managementId) => (
    <details key={record.id} className="rounded-md bg-background/60 px-2 py-1.5">
      <summary className="cursor-pointer text-xs">
        <span className="font-medium">{record.name}</span>
        <span className="ml-2 text-[10px] text-muted-foreground">{record.category || record.id}</span>
        {configuration.providers?.[record.id]?.status === "UNSELECTED" && <span className="ml-2 text-[10px] text-muted-foreground">Not selected</span>}
      </summary>
      <div className="mt-2 space-y-1 pl-4 text-[11px] text-muted-foreground">
        {record.description && <p>{record.description}</p>}
        {record.uses && <p><strong>Uses:</strong> {record.uses}</p>}
        {record.provider && <p><strong>Provider:</strong> {record.provider}</p>}
        {record.providers?.length > 0 && <p><strong>Providers:</strong> {record.providers.join(", ")}</p>}
        {record.models?.length > 0 && <p><strong>Models:</strong> {record.models.join(", ")}</p>}
        {record.inputs?.length > 0 && <p><strong>Inputs:</strong> {record.inputs.join(", ")}</p>}
        {record.outputs?.length > 0 && <p><strong>Outputs:</strong> {record.outputs.join(", ")}</p>}
        {record.implementationFiles?.length > 0 && <p className="break-all"><strong>Implementation:</strong> {record.implementationFiles.join(" · ")}</p>}
        {record.setupFiles?.length > 0 && <p className="break-all"><strong>Setup:</strong> {record.setupFiles.join(" · ")}</p>}
        {record.testFiles?.length > 0 && <p className="break-all"><strong>Tests:</strong> {record.testFiles.join(" · ")}</p>}
        {record.documentationFiles?.length > 0 && <p className="break-all"><strong>Documentation:</strong> {record.documentationFiles.join(" · ")}</p>}
        {record.status && <p><strong>Status:</strong> {record.status}</p>}
      </div>
    </details>
  );

  const allModelsByProvider = providerRecords.map((provider) => {
    const providerKey = Object.entries(PROVIDER_RECORD_IDS).find(([, recordId]) => recordId === provider.id)?.[0];
    const models = modelRecords.filter((model) => (task.modelRefs || []).some((ref) => ref.providerId === providerKey && ref.modelName === model.name));
    return { provider, models, providerKey };
  });

  return <details className="mt-3 rounded-lg border border-border bg-muted/20 p-3">
    <summary className="cursor-pointer text-xs font-semibold text-primary">Task resources · Selectable and view-only catalogues</summary>
    <p className="mt-2 text-[11px] text-muted-foreground">Selectable entries can be set to Default, Priority or Unselected. Other catalogue entries remain visible in read-only mode so you can inspect their descriptions, uses, models and implementation files. These hard-coded selections are local to this page and are not saved or applied to live execution.</p>
    <div className="mt-3 space-y-3">
      <section className="rounded-md border border-border p-2">
        <h4 className="mb-2 text-xs font-semibold">Providers <span className="font-normal text-muted-foreground">({providerOptions.length} total)</span></h4>
        <div className="space-y-2">
          {providerOptions.map((provider) => {
            const selectable = Boolean(configuration.providers[provider.id]);
            const selection = configuration.providers[provider.id];
            const providerModels = allModelsByProvider.find((item) => item.provider.id === provider.id)?.models || [];
            return <div key={provider.id} className="rounded-md bg-background/60 p-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="min-w-0 flex-1 font-medium">{provider.name}</span>
                {selectable ? <select aria-label={"Provider selection for " + provider.name} className="rounded-md border border-border bg-background px-2 py-1" value={selection.status} onChange={(event) => updateSelection("providers", provider.id, event.target.value)}>
                  <option value="DEFAULT">Default</option><option value="PRIORITY">Selected / Priority</option><option value="UNSELECTED">Unselected</option>
                </select> : <span className="text-[10px] text-muted-foreground">View only · not mapped to this task</span>}
                {selection?.status === "PRIORITY" && <input aria-label={"Provider priority for " + provider.name} type="number" min="2" value={selection.priority} onChange={(event) => updatePriority("providers", provider.id, event.target.value)} className="w-16 rounded-md border border-border bg-background px-2 py-1" />}
              </div>
              {providerModels.length > 0 && <div className="ml-3 mt-2 space-y-2 border-l border-border pl-3">
                <p className="text-[10px] font-semibold text-muted-foreground">Task-mapped models ({providerModels.length})</p>
                {providerModels.map((model) => <div key={model.id} className={selection?.status === "UNSELECTED" ? "opacity-50" : ""}>
                  {renderSelector("models", "Model", model)}
                  {selection?.status === "UNSELECTED" && <p className="text-[10px] text-muted-foreground">Provider unselected — its models will not be used.</p>}
                </div>)}
              </div>}
            </div>;
          })}
        </div>
      </section>

      <section className="rounded-md border border-border p-2">
        <h4 className="mb-2 text-xs font-semibold">Functionalities <span className="font-normal text-muted-foreground">({functionalityRecords.length} total)</span></h4>
        <p className="mb-2 text-[10px] text-muted-foreground">Task-related entries have selection controls. Other functionality records are view-only.</p>
        <div className="space-y-2">
          {functionalityRecords.map((record) => configuration.functionality[record.id]
            ? <div key={record.id} className="rounded-md bg-background/60 p-2">{renderSelector("functionality", "Functionality", record)}<p className="mt-1 text-[10px] text-muted-foreground">{record.category} · {record.description}</p></div>
            : renderViewOnlyRecord(record, "functionality"))}
        </div>
      </section>

      {resourceCatalogues.map(([managementId, label]) => {
        const records = getRecords(managementId);
        return <section key={managementId} className="rounded-md border border-border p-2">
          <h4 className="mb-2 text-xs font-semibold">{label} <span className="font-normal text-muted-foreground">({records.length})</span></h4>
          {records.length ? <div className="space-y-2">{records.map((record) => renderViewOnlyRecord(record, managementId))}</div> : <p className="text-[11px] text-muted-foreground">No catalogue records available.</p>}
        </section>;
      })}
    </div>
  </details>;
}

export default function AetherManagementDetailPage() {
  const { managementId } = useParams();
  const [searchParams] = useSearchParams();
  const providerId = searchParams.get("providerId");
  const modelId = searchParams.get("modelId");
  const taskModelName = searchParams.get("modelName");
  const management = getAetherManagement(managementId);
  const [query, setQuery] = useState("");
  const modelCapabilityIds = useMemo(() => {
    if (managementId !== "capability" || !modelId) return null;
    return new Set(AETHER_RECORD_FLOWS.flatMap((flow) => flow.edges)
      .filter((edge) => edge.from[0] === "model" && edge.from[1] === modelId && edge.to[0] === "capability")
      .map((edge) => edge.to[1]));
  }, [managementId, modelId]);
  const providerModelIds = useMemo(() => {
    if (managementId !== "model" || !providerId) return null;
    return new Set(AETHER_RECORD_FLOWS.flatMap((flow) => flow.edges)
      .filter((edge) => edge.from[0] === "provider" && edge.from[1] === providerId && edge.to[0] === "model")
      .map((edge) => edge.to[1]));
  }, [managementId, providerId]);
  const records = useMemo(() => (management?.records || []).filter((record) =>
    (!providerModelIds || providerModelIds.has(record.id)) &&
    (!modelCapabilityIds || modelCapabilityIds.has(record.id)) &&
    (managementId !== "tasks" || !providerId || record.modelRefs?.some((item) => item.providerId === providerId)) &&
    (managementId !== "tasks" || !taskModelName || record.models?.includes(taskModelName)) &&
    (record.name + record.description + record.category + record.uses + record.promptTemplate + record.related + record.files + record.status + (record.models || []).join(" ") + (record.providers || []).join(" ")).toLowerCase().includes(query.toLowerCase())
  ), [management, managementId, query, providerId, taskModelName, providerModelIds, modelCapabilityIds]);

  if (!management) return <AdminPageContainer><PageHeader title="Management not found" description="Select a management area from the Aether Management menu." /><Link className="text-sm text-primary underline" to="/admin/aether-management">View all management areas</Link></AdminPageContainer>;

  const getRecordTarget = ([targetManagementId, recordId]) => {
    const targetManagement = getAetherManagement(targetManagementId);
    const targetRecord = targetManagement?.records?.find((item) => item.id === recordId);
    return targetManagement && targetRecord ? { management: targetManagement, record: targetRecord, href: `/admin/aether-management/${targetManagement.id}#record-${recordId}` } : null;
  };
  const getRecordConnections = (recordId) => AETHER_RECORD_FLOWS.flatMap((flow) => [
    ...(Array.isArray(flow.edges) ? flow.edges : []),
    ...(Array.isArray(flow.branches) ? flow.branches.flatMap((branch) => Array.isArray(branch.edges) ? branch.edges : []) : []),
  ]).filter((edge) => Array.isArray(edge?.from) && edge.from.length >= 2 && Array.isArray(edge?.to) && edge.to.length >= 2)
    .flatMap((edge) => {
    if (edge.from[0] === management.id && edge.from[1] === recordId) {
      const target = getRecordTarget(edge.to);
      return target ? [{ ...target, label: edge.label, direction: "outgoing" }] : [];
    }
    if (edge.to[0] === management.id && edge.to[1] === recordId) {
      const target = getRecordTarget(edge.from);
      return target ? [{ ...target, label: edge.label, direction: "incoming" }] : [];
    }
    return [];
  });
  const relatedManagements = AETHER_MANAGEMENT_RELATIONSHIPS.flatMap(([from, to, relationship]) => {
    const targetId = from === management.id ? to : to === management.id ? from : null;
    const item = AETHER_MANAGEMENTS.find((entry) => entry.id === targetId);
    return item ? [{ ...item, relationship }] : [];
  });

  return <AdminPageContainer>
    <div className="space-y-2">
      <PageHeader title={management.title} description={management.description} />
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link className="text-primary hover:underline" to="/admin/aether-management">Aether Management</Link>
        <span>/</span><span>{management.groupTitle}</span>
      </div>
      <p className="text-xs text-muted-foreground">{management.records.length} reference records <span className="mx-1">·</span> Hard-coded catalogue <span className="mx-1">·</span> Not connected to live provider execution</p>
    </div>

    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Records</h2>
          <p className="text-xs text-muted-foreground">Select a record to view its setup, inputs, outputs and connected data.</p>
        </div>
        <input aria-label="Search records" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm sm:max-w-xs" />
      </div>
      {modelId && management.id === "capability" && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
        <span>Model filter: <strong>{modelId}</strong></span>
        <Link to="/admin/aether-management/capability" className="text-primary underline">Clear filter</Link>
      </div>}
      {providerId && management.id === "model" && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
        <span>Provider filter: <strong>{providerId}</strong></span>
        <Link to="/admin/aether-management/model" className="text-primary underline">Clear filter</Link>
      </div>}
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {records.map((record) => {
          const connections = getRecordConnections(record.id);
          return <article id={`record-${record.id}`} key={record.id} className="scroll-mt-24 p-3 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{record.name}</h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{record.id}</p>
              </div>
              <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-[10px] text-muted-foreground">Reference</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{record.description}</p>
            {management.id === "tasks" && <TaskResourceSelection task={record} />}
            {(management.id === "model" || management.id === "provider") && <div className="mt-3 flex flex-wrap items-center gap-2">
              {management.id === "model" && <Link to={`/admin/aether-management/capability?modelId=${encodeURIComponent(record.id)}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                View related capabilities <span aria-hidden="true">→</span>
              </Link>}
              {management.id === "model" && AETHER_MANAGEMENTS.find((item) => item.id === "tasks")?.records.some((task) => task.models?.includes(record.name)) && <Link to={`/admin/aether-management/tasks?modelName=${encodeURIComponent(record.name)}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                View integrated tasks <span aria-hidden="true">→</span>
              </Link>}
              {management.id === "provider" && ({ "PROVIDER-001": "anthropic", "PROVIDER-002": "google-gemini", "PROVIDER-003": "groq" })[record.id] && <Link to={`/admin/aether-management/tasks?providerId=${({ "PROVIDER-001": "anthropic", "PROVIDER-002": "google-gemini", "PROVIDER-003": "groq" })[record.id]}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                View integrated tasks <span aria-hidden="true">→</span>
              </Link>}
            </div>}
            {connections.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2">
              {connections.map((connection, index) => <Link key={index} to={management.id === "provider" && connection.management.id === "model" && connection.direction === "outgoing" ? connection.href.replace("#", `?providerId=${encodeURIComponent(record.id)}#`) : connection.href} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-primary hover:bg-muted">
                <span>{connection.direction === "incoming" ? "←" : "→"}</span><span className="truncate">{connection.record.name}</span>
              </Link>)}
            </div>}
            <details className="group mt-3">
              <summary className="flex cursor-pointer list-none items-center gap-2 border-t border-border pt-3 text-xs font-medium text-primary">
                <span className="group-open:hidden">View details</span><span className="hidden group-open:inline">Hide details</span>
                <span className="text-muted-foreground">· Inputs, outputs, setup & status</span>
              </summary>
              <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <div><dt className="font-semibold">Inputs</dt><dd className="mt-1 text-muted-foreground">{record.inputs.join(", ")}</dd></div>
                <div><dt className="font-semibold">Expected outputs</dt><dd className="mt-1 text-muted-foreground">{record.outputs.join(", ")}</dd></div>
                {management.id === "prompts" && record.promptTemplate && <div className="sm:col-span-2"><dt className="font-semibold">Prompt template / instruction</dt><dd className="mt-1 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-muted-foreground">{record.promptTemplate}</dd></div>}
                {(management.id === "utilities" || management.id === "functionality" || management.id === "tools" || management.id === "prompts" || management.id === "processing" || management.id === "compatibility" || management.id === "tasks") && record.uses && <div className="sm:col-span-2"><dt className="font-semibold">Uses</dt><dd className="mt-1 text-muted-foreground">{record.uses}</dd></div>}
                {(management.id === "utilities" || management.id === "functionality" || management.id === "tools" || management.id === "prompts" || management.id === "processing" || management.id === "compatibility" || management.id === "tasks") && <div className="sm:col-span-2"><dt className="font-semibold">Provider / Models</dt><dd className="mt-1 break-words text-muted-foreground">{record.providers?.join(", ") || record.provider || "Not provider-specific"}: {record.models?.join(", ") || "Uses injected application services"}</dd></div>}
                <div><dt className="font-semibold">Related resources</dt><dd className="mt-1 break-words text-muted-foreground">{record.related}</dd></div>
                {(management.id === "utilities" || management.id === "functionality" || management.id === "tools" || management.id === "prompts" || management.id === "processing" || management.id === "compatibility" || management.id === "tasks") ? <>
                  <div><dt className="font-semibold">Implementation files</dt><dd className="mt-1 break-all text-muted-foreground">{record.implementationFiles?.join(" · ") || "—"}</dd></div>
                  <div><dt className="font-semibold">{management.id === "utilities" ? "Provider setup files" : "Setup / dependency files"}</dt><dd className="mt-1 break-all text-muted-foreground">{record.setupFiles?.join(" · ") || record.setupNotes || "No separate setup file identified."}</dd></div>
                  <div><dt className="font-semibold">Test files</dt><dd className="mt-1 break-all text-muted-foreground">{record.testFiles?.join(" · ") || "No dedicated test file listed"}</dd></div>
                  <div><dt className="font-semibold">Documentation</dt><dd className="mt-1 break-all text-muted-foreground">{record.documentationFiles?.join(" · ") || "—"}</dd></div>
                </> : <div><dt className="font-semibold">Files / setup</dt><dd className="mt-1 break-words text-muted-foreground">{record.files}</dd></div>}
                <div className="sm:col-span-2"><dt className="font-semibold">Integration / verification status</dt><dd className="mt-1 text-muted-foreground">{record.status}</dd></div>
              </dl>
            </details>
          </article>;
        })}
        {!records.length && <p className="p-6 text-center text-sm text-muted-foreground">{modelId && management.id === "capability" ? "No capability relationship is mapped for this model yet." : "No matching records."}</p>}
      </div>
    </section>

    {relatedManagements.length > 0 && <details className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Related managements <span className="font-normal text-muted-foreground">({relatedManagements.length})</span></summary>
      <div className="mt-3 flex flex-wrap gap-2">
        {relatedManagements.map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">
          {item.title}<span className="ml-1 text-muted-foreground">· {item.relationship}</span>
        </Link>)}
      </div>
    </details>}

    {(management.id === "provider" || management.id === "model") && <details id="record-flow" className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Connected data flow <span className="font-normal text-muted-foreground">· Reference only</span></summary>
      <p className="mt-2 text-xs text-muted-foreground">Illustrative record relationships, not a live execution trace.</p>
      <div className="mt-3 space-y-4">
        {AETHER_RECORD_FLOWS.map((flow) => <div key={flow.id} className="space-y-2">
          <h3 className="text-xs font-semibold">{flow.title}</h3>
          {(flow.edges || []).filter((edge) => Array.isArray(edge?.from) && Array.isArray(edge?.to)).map((edge, index) => {
            const from = getRecordTarget(edge.from);
            const to = getRecordTarget(edge.to);
            if (!from || !to) return null;
            return <div key={index} className="flex flex-wrap items-center gap-2 text-xs">
              <Link className="text-primary hover:underline" to={from.href}>{from.record.name}</Link>
              <span className="text-muted-foreground">→ {edge.label} →</span>
              <Link className="text-primary hover:underline" to={to.href}>{to.record.name}</Link>
            </div>;
          })}
          {flow.branches.map((branch) => <div key={branch.id} className="ml-3 space-y-2 border-l-2 border-border pl-3">
            <p className="text-xs font-medium">{branch.condition}</p>
            {(branch.edges || []).filter((edge) => Array.isArray(edge?.from) && Array.isArray(edge?.to)).map((edge, index) => {
              const from = getRecordTarget(edge.from);
              const to = getRecordTarget(edge.to);
              if (!from || !to) return null;
              return <div key={index} className="flex flex-wrap items-center gap-2 text-xs">
                <Link className="text-primary hover:underline" to={from.href}>{from.record.name}</Link>
                <span className="text-muted-foreground">→ {edge.label} →</span>
                <Link className="text-primary hover:underline" to={to.href}>{to.record.name}</Link>
              </div>;
            })}
          </div>)}
        </div>)}
      </div>
    </details>}

    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Other managements in this group</h2>
      <div className="flex flex-wrap gap-2">
        {AETHER_MANAGEMENTS.filter((item) => item.groupId === management.groupId && item.id !== management.id).map((item) => <Link key={item.id} to={`/admin/aether-management/${item.id}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted">{item.title}</Link>)}
      </div>
    </section>
    <p className="text-xs text-muted-foreground">Static reference catalogue only. Live API, database, credentials and provider execution are not checked on this page.</p>
  </AdminPageContainer>;
}
