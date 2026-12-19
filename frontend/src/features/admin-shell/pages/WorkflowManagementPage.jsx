import { useMemo, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const PERSPECTIVES = [
  { id: "complete", title: "Complete View", subtitle: "All project workflows together.", marker: "01", description: "The complete project architecture: Aether AI, Master Admin, Developer implementation, and shared handoffs." },
  { id: "admin", title: "Master Admin", subtitle: "Project data, resources, and governance.", marker: "02", description: "Admin-owned workflows for maintaining project knowledge, configuring resources, monitoring operations, and governing protected changes." },
  { id: "developer", title: "Developer", subtitle: "Architecture, engineering, and integration.", marker: "03", description: "Technical implementation view across all workflows: UI, routes, services, data, integrations, validation, and recovery." },
  { id: "aether", title: "Aether AI", subtitle: "Understanding, planning, and task execution.", marker: "04", description: "Aether-owned workflows for understanding user intent, planning and executing tasks, using abilities, validating results, and learning." },
];

const parseWorkflows = (source) => source.trim().split("\n").map((line) => {
  const [name, id, journey] = line.split("|");
  return { name, id, journey: journey.split(" > ") };
});

const AETHER_WORKFLOWS = parseWorkflows(`
Core AI Assistant / Chat|chat-assistant|Chat Workspace > Message / Attachment Composer > Response & Artifact View > Message Actions / Retry > Conversation History
Task Intake & Understanding|task-intake|Task Request Preview > Intent & Constraints Review > Context / Attachment Review > Missing Information or Ready State > Continue to Analysis
AI Task Generation|task-generation|Generation Workspace > Context & Instructions > Generation Options > Candidate Task Tree Preview > Validate / Edit > Save Confirmation
Task Result Delivery|result-delivery|Result Overview > Deliverable Preview > Evidence & Limitations > Copy / Export / Follow-up > Delivery History
Task Dependencies & Execution Queue|task-dependencies-queue|Task Tree > Dependency Map > Readiness & Blockers > Queue Order Review > Queue Activity / Recovery
Task Analysis & Decomposition|task-analysis-decomposition|Analysis Overview > Goal & Acceptance Criteria > Proposed Steps > Dependency / Risk Review > Decomposition Result
Execution Planning|execution-planning|Plan Overview > Step & Ability Mapping > Resource / Constraint Review > Order Review > Plan Confirmation
Task Execution|task-execution|Execution Overview > Live Step Workbench > Step Detail / Output > Pause / Retry / Stop Controls > Execution Summary
Output Quality Gate|output-quality|Quality Review Overview > Requirement Checklist > Findings & Corrections > Pass / Limited / Fail Decision > Rework Handoff
Execution Evidence & Verification|execution-verification|Verification Overview > Evidence Collection > Claim-to-Evidence Map > Verification Findings > Verified / Partial / Unverified Result
Resource Discovery|resource-discovery|Required Capabilities > Resource Catalogue Search > Candidate Capability Detail > Compatibility Comparison > Discovery Summary
Resource Resolution & Readiness|resource-resolution|Readiness Overview > Assigned / Default Resource Review > Constraint Conflict Detail > Ready or Blocked Decision > Resource Request Handoff
Aether Ability Routing|ability-routing|Ability Routing Overview > Task Step Capability Map > Eligible Ability Comparison > Dependency Check > Routing Plan
Optional AI Abilities|optional-abilities|Ability Suggestions > Ability Detail / Relevance > Input Context Preview > Run / Skip Decision > Ability Output Review
Execution Learning|execution-learning|Learning Inbox > Signal / Feedback Detail > Fact vs Assumption Review > Retention Eligibility > Learning Record / Deferred State
Knowledge Acquisition & Drafting|knowledge-acquisition|Knowledge Goal > Source Scope > Research / Extraction Workbench > Draft & Provenance Review > Submit / Revise
Idea Generation Ability|idea-generation|Idea Brief > Constraint & Audience Context > Idea Board > Compare / Group > Selected Ideas & Next Steps
Problem Solving Ability|problem-solving|Problem Brief > Facts & Unknowns > Root-Cause Map > Solution Comparison > Recommendation & Risks
Research Ability|research|Research Brief > Source Strategy > Research Workbench > Findings & Citation Review > Research Report / Gaps
Critical Thinking Ability|critical-thinking|Claim / Decision Brief > Fact & Assumption Split > Evidence / Logic Review > Counterargument Panel > Balanced Assessment
Goal Planning Ability|goal-planning|Goal Brief > Scope & Timeframe > Milestone Builder > Dependency / Resource Review > Plan Acceptance
Progress Tracking Ability|progress-tracking|Goal / Task Overview > Actual Progress Timeline > Planned vs Actual Comparison > Blocker Detail > Next Actions
Communication Ability|communication|Communication Brief > Recipient / Tone / Channel > Draft Editor > Clarity & Safety Review > Draft / Authorized Send Outcome
Tool Usage Ability|tool-usage|Tool Requirement > Eligible Tool Catalogue > Permission / Input Review > Tool Run Workbench > Output & Provenance Review
Content Creation Capability|content-creation|Creative Brief > References & Constraints > Content Structure > Creation Workbench > Quality / Format Review > Editable Deliverable
Professional Capabilities|professional-capabilities|Profession & Outcome Brief > Standards / Skills Context > Professional Workflow Plan > Deliverable Workbench > Domain Quality Review
Universal File Processing|file-processing|File Intake > Type / Safety / Limit Review > Operation Selection > Processing Workbench > Preview / Integrity Check > Artifact or Unsupported Result
Universal AI Input Intake|universal-input-intake|Input Source Detection > Text / File / URL / Media Intake > Metadata & Permission Review > Modality Classification > Accepted / Rejected Intake Result
AI Input Normalization & Context Mapping|input-normalization|Raw Input Inspection > Format / Encoding Detection > Content Extraction > Canonical Representation > Context & Provenance Mapping > Normalized Input Package
Model Capability Negotiation|model-capability-negotiation|Task Modality Requirements > Provider / Model Capability Lookup > Context / Token / Size Constraints > Compatibility Decision > Eligible Model Set or Blocker
Provider Request Adaptation|provider-request-adaptation|Canonical Request > Provider Adapter Selection > Prompt / Message Mapping > Tool / Schema / Media Mapping > Provider Request Validation > Dispatch or Unsupported Result
AI Output Normalization|output-normalization|Provider Response Intake > Response Type Detection > Text / Tool / Media / Structured Parsing > Canonical Output Mapping > Usage / Finish / Error Mapping > Normalized Result
Multimodal Output Delivery|multimodal-output-delivery|Normalized Result > Artifact & Media Assembly > Format / Safety Validation > Preview & Rendering > Export / Delivery Options > User Result
`);


const AETHER_FLOW_EXPLANATIONS = {
  "chat-assistant": { purpose: "Handle the user's conversational interaction and present responses or artifacts.", trigger: "A user opens a conversation, sends a message, adds an attachment, or retries a message.", inputs: ["Message text and conversation reference", "Attachments and their validated file references", "Assistant profile, permitted context, and response preferences"], decisions: ["Is the message valid and within the current conversation?", "Does it require a direct answer, a tool/ability, or a task workflow?", "Can the response or artifact be safely presented?"], outputs: ["Assistant response or generated artifact", "Message and conversation activity state", "Retry, error, or follow-up state when needed"], dependencies: ["Identity & workspace access", "Storage & chat attachments", "Assistant configuration and permitted AI provider"], completion: "The response or artifact is presented with its status; failures remain visible and retryable where supported." },
  "task-intake": { purpose: "Convert a user's request into a clear, bounded task brief.", trigger: "A user request is identified as work that needs task handling.", inputs: ["Original request and desired outcome", "Relevant conversation, files, and available context", "User constraints, permissions, and explicit provider/model preferences"], decisions: ["Is the intent sufficiently clear to proceed?", "Are required details or inputs missing?", "Is this a task, a question, or a request requiring an authorized handoff?"], outputs: ["Normalized task brief", "Constraints and acceptance expectations", "Ready-for-analysis or needs-input state"], dependencies: ["Core AI assistant", "Identity & access", "Knowledge store and attachment context when relevant"], completion: "The task intent, expected result, constraints, and next action are explicit." },
  "task-generation": { purpose: "Generate a structured task or task tree from a goal and instructions.", trigger: "The user or an authorized workflow requests task generation.", inputs: ["Goal, domain, and generation instructions", "Context, scope, and constraints", "Requested task structure and output options"], decisions: ["Is the generation scope clear?", "Are proposed tasks actionable and non-duplicative?", "Does the generated structure satisfy the requested format?"], outputs: ["Candidate task tree with descriptions and relationships", "Validation findings and editable generation result", "Save-ready task content when accepted"], dependencies: ["Task intake/context", "Task generation prompt and AI profile", "Relevant classifications and available generation resources"], completion: "A coherent, validated task structure is presented or saved only through the authorized task flow." },
  "result-delivery": { purpose: "Present the completed or partial task outcome in a usable form.", trigger: "Execution and required quality/verification stages produce a deliverable or a terminal status.", inputs: ["Task result and generated artifacts", "Quality and verification findings", "Known limitations, evidence, and delivery preferences"], decisions: ["Is the result complete, partial, blocked, or failed?", "Which artifacts and evidence can be shared?", "Is a follow-up action required?"], outputs: ["Result summary and accessible deliverables", "Evidence and limitation notes", "Delivery status and suggested next action"], dependencies: ["Task execution", "Quality gate", "Evidence verification", "Storage or export capability when needed"], completion: "The user receives an accurate result with clear status, artifacts, and limitations." },
  "task-dependencies-queue": { purpose: "Order tasks according to prerequisites and execution readiness.", trigger: "A task tree or set of tasks is ready for dependency analysis.", inputs: ["Tasks and parent/child relationships", "Prerequisite links and task statuses", "Priority, constraints, and blocker information"], decisions: ["Which tasks are ready now?", "Which tasks are blocked by prerequisites?", "Is there a dependency conflict or cycle that needs resolution?"], outputs: ["Dependency-aware execution order", "Ready, waiting, and blocked task groups", "Queue changes and blocker explanations"], dependencies: ["Task analysis/decomposition", "Task status and dependency definitions", "Execution planning"], completion: "The queue has a valid order and every blocked task has an identifiable prerequisite." },
  "task-analysis-decomposition": { purpose: "Analyze the goal and break it into executable steps with acceptance criteria.", trigger: "An intake brief is ready for planning.", inputs: ["Normalized task brief", "Expected outcomes and constraints", "Relevant domain knowledge and known dependencies"], decisions: ["What work packages are necessary?", "What risks, unknowns, or dependencies exist?", "How will each step be judged as complete?"], outputs: ["Subtasks and proposed sequence", "Acceptance criteria and risk notes", "Decomposition ready for dependency planning"], dependencies: ["Task intake", "Knowledge/context retrieval", "Dependency queue"], completion: "The task is decomposed into actionable steps with measurable outcomes and identified risks." },
  "execution-planning": { purpose: "Create a feasible plan for carrying out the task.", trigger: "Analysis and dependency ordering provide a sufficiently defined task.", inputs: ["Task steps and acceptance criteria", "Dependency order, deadlines, and constraints", "Candidate abilities and resource requirements"], decisions: ["What is the safest and most efficient step order?", "Which abilities/resources are needed per step?", "Which steps can proceed and which must wait?"], outputs: ["Execution plan and step-to-ability mapping", "Resource and constraint requirements", "Plan ready for routing or revision"], dependencies: ["Task analysis", "Dependency queue", "Ability routing and resource discovery"], completion: "Every planned step has an order, intended capability, and known prerequisites." },
  "task-execution": { purpose: "Perform the planned task steps and track their outcomes.", trigger: "A confirmed plan has ready dependencies, permissions, and resources.", inputs: ["Approved execution plan", "Task context, instructions, and assigned resources", "Step constraints and expected outputs"], decisions: ["Can the next step safely start?", "Should the step continue, pause, retry, or stop?", "Does a failure require correction or an Admin handoff?"], outputs: ["Step results and task artifacts", "Execution status, logs, and error details", "Quality-review handoff"], dependencies: ["Execution planning", "Ability routing", "Resource readiness", "Required permissions and tools"], completion: "All executable steps have outcomes and the task is handed to quality review or explicitly marked partial/blocked/failed." },
  "output-quality": { purpose: "Assess whether the produced output meets the user's requirements.", trigger: "A task step or final deliverable is available for review.", inputs: ["Requested outcome and acceptance criteria", "Generated output and artifacts", "Relevant quality, safety, and format constraints"], decisions: ["Does the output satisfy each criterion?", "Can a defect be corrected safely?", "Should it pass, pass with limitations, or return for rework?"], outputs: ["Quality findings and corrections", "Pass, limited, or fail decision", "Rework instructions when required"], dependencies: ["Task execution", "Task brief and acceptance criteria", "Evidence verification"], completion: "Every required quality criterion has a recorded result and unresolved defects are routed for rework." },
  "execution-verification": { purpose: "Verify claims and deliverables using traceable evidence.", trigger: "An output passes the initial quality review or needs factual verification.", inputs: ["Output claims and deliverable references", "Source material, test results, or execution evidence", "Verification rules and known limitations"], decisions: ["Is each important claim supported?", "Is the evidence current, relevant, and sufficient?", "Should the result be verified, partial, or unverified?"], outputs: ["Claim-to-evidence mapping", "Verification findings and confidence limitations", "Verified status for result delivery"], dependencies: ["Task execution", "Output quality gate", "Available source/evidence references"], completion: "Important claims are linked to evidence or explicitly marked unsupported/uncertain." },
  "resource-discovery": { purpose: "Find candidate resources that can satisfy task capability requirements.", trigger: "Planning or routing identifies a required capability/resource.", inputs: ["Capability and operation requirements", "Task constraints and user-specified provider/model preference", "Available resource catalogue and assignment information"], decisions: ["Which resources match the capability?", "Do they satisfy constraints and preference?", "Is a resource absent and therefore needs collection?"], outputs: ["Ranked compatible candidates", "Capability match and gap summary", "Resource request handoff when no suitable candidate exists"], dependencies: ["Execution planning", "Provider/model catalogue", "Ability requirements and resource assignments"], completion: "Suitable candidates are identified or the exact missing resource requirement is documented for Admin." },
  "resource-resolution": { purpose: "Select and confirm the resource that may actually be used for execution.", trigger: "Resource discovery returns candidates or an existing task assignment.", inputs: ["Assigned resources and eligible candidates", "Task-specific constraints and user preference", "Availability, permissions, configuration, and health signals"], decisions: ["Is the assigned resource usable and authorized?", "Does the explicit user choice exist and meet constraints?", "Should execution proceed or wait for Admin provisioning?"], outputs: ["Resolved resource selection and readiness state", "Reason for ready/blocked decision", "Resource collection request when required"], dependencies: ["Resource discovery", "Admin provider/model/setup configuration", "Permission and health checks"], completion: "A permitted ready resource is selected, or the task is explicitly blocked with an Admin request; no silent substitution." },
  "ability-routing": { purpose: "Route each task step to an appropriate Aether ability or capability.", trigger: "A task plan contains steps that require specialized capabilities.", inputs: ["Task step intent and expected output", "Ability catalogue, capability definitions, and constraints", "Ability dependencies and required resources"], decisions: ["Which ability best matches the step?", "Are its dependencies and permissions satisfied?", "Can the step use a core capability or must it wait for a resource?"], outputs: ["Step-to-ability routing plan", "Ability dependency/readiness findings", "Unroutable capability gap for resolution"], dependencies: ["Execution planning", "Ability catalogue", "Resource discovery and readiness"], completion: "Every executable step has a compatible ability route or a clear reason it cannot be routed." },
  "optional-abilities": { purpose: "Offer relevant optional abilities that may improve a task without making them mandatory.", trigger: "A task context indicates a potentially useful optional capability.", inputs: ["Current task goal and context", "Optional ability descriptions and prerequisites", "User constraints and permission scope"], decisions: ["Would the ability materially help?", "Is its use permitted and worth the cost/complexity?", "Should it run, be skipped, or be offered for user choice?"], outputs: ["Ability recommendation and rationale", "Optional ability output when run", "Skip decision and reason"], dependencies: ["Task context", "Ability catalogue", "Resource readiness if the ability needs external resources"], completion: "The optional ability is used only when relevant and permitted, otherwise skipped without blocking the core task." },
  "execution-learning": { purpose: "Capture eligible signals from completed work for future reuse and evaluation.", trigger: "Execution, user feedback, or verification produces a potential learning signal.", inputs: ["Task outcome and execution evidence", "User feedback and quality findings", "Source, confidence, sensitivity, and retention context"], decisions: ["Is this a reusable fact, preference, or merely an assumption?", "Is retention permitted and useful?", "Should it be retained, deferred, or discarded?"], outputs: ["Eligible learning candidate or record", "Provenance and confidence details", "Deferred/rejected reason when not eligible"], dependencies: ["Task execution", "Quality/evaluation results", "Knowledge governance and retention rules"], completion: "Only eligible, traceable learning is retained; uncertain or disallowed signals are not promoted as facts." },
  "knowledge-acquisition": { purpose: "Acquire and structure knowledge for a defined knowledge goal.", trigger: "A task requires research, extraction, or a new knowledge collection.", inputs: ["Knowledge question or acquisition goal", "Allowed source scope and constraints", "Required output structure and provenance expectations"], decisions: ["Which sources are relevant and permitted?", "Is information sufficiently supported?", "What gaps or conflicting statements remain?"], outputs: ["Structured knowledge draft", "Source/provenance references and gaps", "Review-ready knowledge submission"], dependencies: ["Research ability", "File/web/source access when authorized", "Knowledge store governance"], completion: "A traceable draft is prepared with sources, uncertainty, and unresolved gaps clearly identified." },
  "idea-generation": { purpose: "Generate and organize candidate ideas against a defined brief.", trigger: "The user asks for ideas, options, concepts, or creative directions.", inputs: ["Idea brief, audience, and desired outcome", "Constraints, references, and evaluation preferences", "Relevant context and domain knowledge"], decisions: ["Which directions fit the brief?", "Are ideas distinct, feasible, and within constraints?", "Which candidates should be grouped or prioritized?"], outputs: ["Organized idea set", "Comparison rationale and trade-offs", "Selected ideas and practical next steps"], dependencies: ["Task intake", "Relevant context/research", "Content creation ability when an idea becomes an artifact"], completion: "The user receives distinct, relevant ideas with enough rationale to choose a direction." },
  "problem-solving": { purpose: "Diagnose a problem and compare practical solutions.", trigger: "The user presents a problem, failure, or decision requiring resolution.", inputs: ["Problem statement and observed symptoms", "Known facts, constraints, and evidence", "Desired state and acceptable trade-offs"], decisions: ["What is fact versus assumption?", "Which root causes are supported?", "Which solution best balances effectiveness, risk, and effort?"], outputs: ["Root-cause hypotheses and evidence", "Compared solution options and risks", "Recommended next action with uncertainty noted"], dependencies: ["Task analysis", "Research or critical thinking when needed", "Relevant domain context"], completion: "A reasoned solution path is presented with evidence, assumptions, risks, and next steps." },
  "research": { purpose: "Investigate a question using relevant, credible sources.", trigger: "The task requires external or supplied-source investigation.", inputs: ["Research question and scope", "Source quality, recency, and citation requirements", "Available browsing/files and user constraints"], decisions: ["Which sources are authoritative and current?", "Do sources agree or conflict?", "Is the evidence sufficient to answer?"], outputs: ["Findings with source citations", "Evidence gaps and conflicting information", "Structured research report"], dependencies: ["Knowledge acquisition when a reusable knowledge draft is needed", "Authorized source access", "Critical thinking"], completion: "The report answers the research question with traceable sources and clearly stated gaps." },
  "critical-thinking": { purpose: "Evaluate claims, arguments, and decisions for evidence and logical consistency.", trigger: "A task involves judgment, competing claims, or a consequential decision.", inputs: ["Claim, argument, or decision question", "Facts, assumptions, evidence, and context", "Evaluation criteria and relevant counterpositions"], decisions: ["Which statements are verified facts or assumptions?", "Are there reasoning gaps or counterexamples?", "What conclusion is proportionate to the evidence?"], outputs: ["Evidence/assumption separation", "Counterarguments and reasoning assessment", "Balanced conclusion with uncertainty"], dependencies: ["Research and source evidence where needed", "Problem-solving", "Task context"], completion: "The assessment addresses key evidence and counterarguments without overstating certainty." },
  "goal-planning": { purpose: "Turn a desired outcome into milestones and an actionable plan.", trigger: "The user defines a goal that needs structured planning.", inputs: ["Goal, timeframe, and success definition", "Starting position, constraints, and available resources", "Dependencies and priority preferences"], decisions: ["Is the goal measurable and feasible?", "What milestones and sequence are appropriate?", "Which risks or resources may block progress?"], outputs: ["Milestones and target outcomes", "Dependency/resource considerations", "Accepted or revisable goal plan"], dependencies: ["Task analysis", "Progress tracking", "Relevant classifications/context"], completion: "The goal has measurable milestones, realistic sequencing, and explicit constraints." },
  "progress-tracking": { purpose: "Compare actual progress against the agreed plan and identify next actions.", trigger: "A tracked goal or task receives a status update or progress review.", inputs: ["Planned milestones and target dates", "Actual task status and completed evidence", "Blockers, changes, and recent updates"], decisions: ["Is progress on track, delayed, or blocked?", "Has the goal or plan changed?", "What is the most useful next action?"], outputs: ["Planned-versus-actual progress summary", "Blocker and variance details", "Updated next actions or escalation"], dependencies: ["Goal planning", "Task status/history", "Task dependencies and execution"], completion: "Progress is represented accurately and variances have an owner or next action." },
  "communication": { purpose: "Prepare clear communication suited to its recipient and channel.", trigger: "The user asks to draft, refine, or deliver a communication.", inputs: ["Purpose, recipient, and channel", "Key facts, desired tone, and constraints", "User-provided context and approval requirements"], decisions: ["Is the audience and purpose clear?", "Are claims accurate and tone appropriate?", "Is this draft-only or explicitly authorized to send?"], outputs: ["Communication draft", "Clarity and tone review", "Send outcome only when an authorized send action is explicitly requested and available"], dependencies: ["Task intake and context", "Research/verification for factual claims", "Connected communication tool and authorization if sending"], completion: "A fit-for-purpose draft is delivered; external sending never occurs without explicit authorization." },
  "tool-usage": { purpose: "Select and operate an authorized tool to complete a task step.", trigger: "A planned step requires an external or local tool action.", inputs: ["Tool operation and required arguments", "Available tool catalogue, permissions, and account scope", "User authorization and safety constraints"], decisions: ["Is the tool available and authorized?", "Are inputs valid and within scope?", "Did the tool succeed, fail, or require recovery?"], outputs: ["Tool result and provenance", "Action status and error details", "Follow-up or recovery instruction"], dependencies: ["Ability routing", "Plugin/tool setup and permissions", "Resource readiness"], completion: "The tool action has a confirmed outcome and its result is traceable; unauthorized actions are not attempted." },
  "content-creation": { purpose: "Create a structured content artifact from a creative brief.", trigger: "The user requests written, visual, or other supported content creation.", inputs: ["Creative brief and intended audience", "Format, style, references, and constraints", "Required assets and delivery format"], decisions: ["Which structure and medium satisfy the brief?", "Are references and assets usable?", "Does the draft meet quality and format requirements?"], outputs: ["Editable or exportable content artifact", "Preview and quality findings", "Limitations or unsupported-format notice"], dependencies: ["Idea generation when concept work is needed", "File processing and storage when required", "Relevant creation ability/resources"], completion: "The requested artifact is delivered in the supported format with a usable preview or clear limitation." },
  "professional-capabilities": { purpose: "Apply relevant professional knowledge and standards to a domain-specific task.", trigger: "A request requires a profession-specific method, skill, or deliverable.", inputs: ["Professional task and expected deliverable", "Relevant profession, skill, standards, and domain context", "Constraints, evidence, and user requirements"], decisions: ["Which professional method or standard applies?", "Is the available context sufficient?", "Does the deliverable meet domain-specific criteria?"], outputs: ["Domain-specific work plan or deliverable", "Standards/quality review and assumptions", "Uncertainty or need for qualified human review where appropriate"], dependencies: ["Human activity/classification context when relevant", "Research and critical thinking", "Content/file abilities as required"], completion: "The deliverable is aligned to the stated domain criteria and its assumptions/limitations are explicit." },
  "file-processing": { purpose: "Safely inspect, extract, transform, create, or validate supported files.", trigger: "A user supplies a file or requests a file operation.", inputs: ["File bytes/reference and detected format", "Requested operation and output format", "Security, size, and processing constraints"], decisions: ["Is the file type supported and safe to process?", "Which operations are available for this format?", "Did parsing/transformation preserve integrity?"], outputs: ["Extracted content or transformed artifact", "Preview, validation, and integrity findings", "Unsupported or rejected result with reason"], dependencies: ["Chat attachment/storage intake", "Format-specific processing capability", "Task execution and artifact delivery"], completion: "The requested supported operation completes with an integrity/preview check, or the unsupported reason is reported." },
  "universal-input-intake": { purpose: "Accept and classify user or workflow inputs across supported modalities and sources.", trigger: "A user or connected workflow supplies text, files, media, structured data, or a URL.", inputs: ["Input payload or secure file/reference", "Source, conversation, task, and user context", "Declared modality and handling constraints when provided"], decisions: ["What input types are present and are they supported?", "Are size, safety, access, and integrity checks satisfied?", "Does the input need extraction, conversion, or a clear unsupported response?"], outputs: ["Classified input manifest", "Validated references and metadata", "Accepted, partially accepted, or rejected intake status"], dependencies: ["Chat attachments and storage", "Universal file processing", "Input normalization"], completion: "Every received input has a detected type, validation state, provenance, and an explicit accepted or rejected outcome." },
  "input-normalization": { purpose: "Convert heterogeneous inputs into a consistent internal representation without losing source meaning or provenance.", trigger: "Input intake accepts one or more payloads for AI processing.", inputs: ["Validated input manifest and source payloads", "Extraction / parsing capability for each format", "Task context, language, and preservation requirements"], decisions: ["Which parser or converter is appropriate?", "What content can be extracted reliably?", "What metadata, structure, and provenance must be retained?"], outputs: ["Canonical input package", "Extracted text, structured content, and modality references", "Warnings for partial extraction or unsupported elements"], dependencies: ["Universal input intake", "Universal file processing", "Modality processing contracts"], completion: "The canonical package preserves source references, structure, metadata, and extraction limitations." },
  "model-capability-negotiation": { purpose: "Determine whether a provider/model can satisfy the requested input, output, and execution requirements.", trigger: "A task is ready for model/resource selection or its modality requirements change.", inputs: ["Normalized task and input modality manifest", "Provider/model capability registry and health", "Context, token, size, output, tool, and policy constraints"], decisions: ["Does the candidate support every required modality and operation?", "Can conversion bridge a limitation without changing user intent?", "Is the selected model allowed and operationally ready?"], outputs: ["Capability match and compatibility explanation", "Eligible candidates with limitations", "Explicit blocker or Admin resource-collection handoff when none qualify"], dependencies: ["Provider/model lifecycle", "Admin capability registry", "Input normalization", "Resource readiness"], completion: "A model is selected only when required capabilities and constraints are verified; otherwise the blocker is explicit." },
  "provider-request-adaptation": { purpose: "Translate the canonical task/input contract into the exact request structure supported by a selected provider.", trigger: "Capability negotiation selects an eligible provider/model.", inputs: ["Canonical request and normalized input package", "Provider adapter and model-specific request schema", "Tool, response-format, and generation settings"], decisions: ["How should messages, roles, media, tools, and schemas map?", "Are any required fields or modalities unsupported?", "Does the adapted request pass provider-specific validation?"], outputs: ["Provider-native request payload", "Adapter mapping and compatibility warnings", "Validated dispatch request or explicit adaptation failure"], dependencies: ["Model capability negotiation", "Provider setup and credentials", "Provider adapter catalogue"], completion: "The provider request matches the selected model's documented contract, or dispatch is stopped with a specific reason." },
  "output-normalization": { purpose: "Convert provider-specific responses into a consistent result contract while retaining content and execution metadata.", trigger: "A provider returns a response, tool call, media artifact, or error.", inputs: ["Raw provider response and response headers/metadata", "Provider adapter response schema", "Original task acceptance criteria and requested output format"], decisions: ["Which response blocks, tool calls, and artifacts are present?", "Is the response complete, truncated, refused, or errored?", "Can content be normalized without losing structure or meaning?"], outputs: ["Canonical AI result with typed content blocks", "Usage, finish, refusal, error, and provenance metadata", "Partial/unsupported response warnings"], dependencies: ["Provider request adaptation", "Provider-specific response adapters", "Output quality gate"], completion: "The result preserves content blocks, artifacts, tool calls, and provider status in a stable internal schema." },
  "multimodal-output-delivery": { purpose: "Validate, render, and deliver normalized text, structured data, media, and generated artifacts.", trigger: "A canonical AI result is ready for quality review and presentation.", inputs: ["Normalized result and artifact references", "Requested output format and delivery preferences", "Safety, integrity, rendering, and export constraints"], decisions: ["Which renderers or converters are required?", "Are artifacts safe, complete, accessible, and valid?", "Can the requested format be delivered or should a limitation be disclosed?"], outputs: ["Rendered response and downloadable/previewable artifacts where supported", "Format and integrity validation results", "Delivery status and explicit limitations"], dependencies: ["Output normalization", "Universal file processing", "Result delivery and storage"], completion: "Each output block is rendered or delivered in a supported form, with unavailable formats and conversion limitations clearly identified." },
};

const ADMIN_WORKFLOWS = parseWorkflows(`
AI Provider & Model Lifecycle|provider-model-lifecycle|Provider / Model Overview > Provider Detail > Model Catalogue > Capability & Health Review > Activate / Deactivate Confirmation > Usage / Health Detail
Provider Setup & Integration|provider-setup|Setup Catalogue > Provider Setup Form > Secure Credential Entry > Connection Test > Save / Activation Review > Setup Health Detail
Human Activity & Classification Management|classification-management|Classification Workspace > Domain / Type Selector > Records Catalogue > Record Editor > Alias & Relationship Manager > Usage / Impact Detail
AI Profiles & Assistant Configuration|ai-profile-configuration|Profile Overview > Profile Detail > Behavior / Defaults Editor > Provider Compatibility Review > Save / Activation Confirmation > Effective Configuration
AI Operations & Usage Monitoring|ai-operations-monitoring|Operations Overview > Time / Scope Filters > Usage & Health Dashboard > Execution / Activity Drill-down > Anomaly Detail > Related Workflow
Approvals & Protected Change Governance|approval-governance|Approval Inbox > Request Detail > Scope / Risk / Evidence Review > Approve / Reject / Revise Decision > Decision History
Audit & Activity Recording|audit-activity|Audit Overview > Search / Filter > Event Detail > Actor / Target / Correlation Trace > Export / Retention Information
Admin Notifications|notifications|Notification Centre > Notification Detail > Related Request / Workflow > Read / Unread State > Delivery / Empty / Error State
Database Connectivity & Operations|database-operations|Database Health Overview > Connection Detail > Permitted Schema / Operation Inspection > Risk Preview > Authorization Gate > Operation Outcome / Audit
Application Diagnostics|diagnostics|Diagnostics Overview > Scope / Time Selection > Diagnostic Signals > Error / Dependency Correlation > Troubleshooting Detail > Verification Outcome
System Monitoring & Recovery|system-monitoring|System Health Overview > Service Detail > Dependency Impact Map > Recovery Procedure Review > Authorized Action > Health Re-check
Security & Encryption Management|security-management|Security Overview > Control Detail > Impact / Prerequisite Review > Protected Configuration Editor > Authorization / Audit > Effective State
Admin System Configuration|admin-settings|Settings Categories > Setting Detail > Configuration Editor > Validation / Dependency Review > Save Confirmation > Effective State
Feature & Capability Management|feature-management|Capability Catalogue > Capability Detail > Dependency / Impact View > Supported Configuration > Change Confirmation > Effective Availability
Admin Page & Navigation Management|page-navigation-management|Page Catalogue > Page Detail > Ownership / Permission Review > Navigation Proposal > Route / Access Validation > Supported Save or Planned-State Explanation
Plugins & External Integrations|plugin-integration|Integration Catalogue > Integration Detail / Scopes > Authorization > Connection Test > Capability Assignment > Disconnect / Recovery
Workflow Automation & Scheduled Operations|workflow-automation|Automation Overview > Trigger & Goal Builder > Workflow Step Selector > Conditions / Permissions Review > Enable Confirmation > Run History / Pause / Recovery
AI Capability Registry Governance|ai-capability-registry|Capability Catalogue > Provider / Model Detail > Input / Output Modality Matrix > Operation & Limit Review > Evidence / Version Review > Publish or Retire Capability
AI Format & Compatibility Policy|ai-format-compatibility|Format Policy Catalogue > Canonical Contract Review > Conversion Rules > Safety / Size / Retention Limits > Validation & Approval > Effective Policy
`);

const SHARED_WORKFLOWS = parseWorkflows(`
Resource Collection Requests|resource-collection|Aether: Blocked Task > Request Summary > Waiting State > Readiness Re-check / Admin: Request Queue > Request Detail > Provision Resource > Done or Cancel > Request History
Aether Self-improvement & Evolution|self-improvement|Aether: Learning Signals > Improvement Candidate > Benefit / Risk Proposal > Proposal Status / Admin: Review Queue > Proposal Detail > Approve / Reject / Revise > Manual Deployment Governance
AI Evaluation & Performance Review|ai-evaluation|Aether: Evaluation Result / Feedback > Learning Signal Summary / Admin: Evaluation Dashboard > Evaluation Detail > Trend / Operational Context
Advanced Aether Evolution|advanced-aether|Aether: Approved Change Status > Capability Impact / Admin: Protected Change Review > Manual Release Authorization > Rollout / Rollback Review
Execution Prompts & History|execution-prompts-history|Aether: Task Execution Prompt Context > Run Detail / Result History / Admin: Authorized Prompt Governance > Shared History Review
Identity, Roles & Workspace Access|identity-access|Aether: Sign-in / Session > Aether Workspace Access > Access Denied / Expired Recovery / Admin: Admin Session > Workspace Authorization > Role / Permission Detail
Storage & Chat File Attachments|storage-file-attachments|Aether: Attachment Composer > Upload / Validation > File Preview / Reference > Use in Task / Admin: Authorized Storage Configuration > Operational Detail
Knowledge Store & Retrieval|knowledge-store|Aether: Knowledge Search > Context Preview > Source Detail / Provenance > Use in Task / Admin: Knowledge Governance > Catalogue Review
Software & Development Capability Area|software-development|Developer: Software Task Brief > Scope / Repository Constraints > Change Plan > Patch Review > Checks / Admin: Approval or Governance View when protected authority is required
Universal AI Input / Output Contract|ai-io-contract|Developer: Canonical Input / Output Schema > Provider Adapter Contract > Typed Content Blocks > Compatibility Tests > Versioned Contract / Aether: Normalize Input > Invoke Model > Normalize Output > Deliver Result
Cross-Modal Processing & Conversion|cross-modal-processing|Aether: Detect Modality > Extract / Convert > Preserve Provenance > Process > Re-encode / Render / Admin: Govern Supported Formats, Limits, and Conversion Policies
`);

const GROUPS = [
  { id: "aether", title: "Aether AI Workflows", description: "User intent, task lifecycle, abilities, knowledge, and execution.", items: AETHER_WORKFLOWS },
  { id: "admin", title: "Master Admin Workflows", description: "Project knowledge, providers, resources, operations, and governance.", items: ADMIN_WORKFLOWS },
  { id: "shared", title: "Shared Workflows & Handoffs", description: "Contracts connecting Aether AI, Master Admin, and Developer.", items: SHARED_WORKFLOWS },
];

const getPerspectiveProcess = (workflow, perspective) => {
  if (perspective === "admin") return {
    title: "Master Admin execution process",
    steps: [
      `Open ${workflow.name} and identify its owner, purpose, trigger, and expected result.`,
      "Review the related project records, classifications, resources, permissions, and current configuration.",
      "Identify exactly what is missing, outdated, conflicting, or needs an authorized decision.",
      "Create or update only the relevant project data or configuration; preserve unrelated records.",
      "Validate required fields, relationships, access rules, and downstream impact.",
      "Approve or reject protected changes where required, then publish the authorized state and review its audit trail.",
    ],
    changes: [
      "Project knowledge, configuration, resource assignment, or approval state may change.",
      "The workflow's authorized inputs and availability to Aether or other project areas are updated.",
      "Related workflows may receive updated data or a handoff; unrelated data should remain unchanged.",
    ],
    result: "A governed and validated project state, or a clearly recorded pending / rejected decision.",
  };
  if (perspective === "developer") return {
    title: "Developer implementation process",
    steps: [
      `Inspect the existing ${workflow.name} page, route, components, and current behavior before editing.`,
      "Map the user journey, UI states, permissions, inputs, outputs, and acceptance criteria.",
      "Trace existing APIs, services, data relationships, integrations, and reusable components.",
      "Implement the smallest required frontend change; add or modify backend/data contracts only when the workflow genuinely requires it.",
      "Handle loading, empty, validation, permission-denied, failure, retry, and recovery states.",
      "Run relevant checks, verify the end-to-end path, and record evidence plus any remaining gaps.",
    ],
    changes: [
      "Application code and user-visible workflow behavior may change.",
      "Existing API or data behavior changes only when explicitly required and verified.",
      "Other workflows may be affected through shared components or contracts; identify and test those dependencies.",
    ],
    result: "A working, integrated, testable workflow with documented implementation evidence and known limitations.",
  };
  return {
    title: "Aether AI execution process",
    steps: [
      `Receive the trigger or request for ${workflow.name}; identify the user's intent, desired outcome, and constraints.`,
      "Collect the required context, files, classifications, history, and permitted instructions.",
      ...workflow.journey.map((stage, index) => `Stage ${index + 1}: ${stage}.`),
      "Check required abilities, providers, tools, permissions, and resource readiness before using them.",
      "If a required resource or authorization is missing, stop the dependent action and create the appropriate Admin handoff instead of silently substituting.",
      "Validate the result against the request, capture evidence and limitations, then deliver the result and next-step status.",
    ],
    changes: [
      "The current task's execution state may move through ready, running, blocked, completed, or failed.",
      "Task outputs, artifacts, verification evidence, and handoff records may be produced.",
      "Learning or reusable knowledge is proposed only when eligible; it must not silently change protected system configuration.",
    ],
    result: "A verified result, a partial result with limitations, or an explicit blocked / Admin handoff state.",
  };
};


const getAdminDeveloperFlowExplanation = (workflow, groupId, perspectiveId) => {
  const stages = workflow.journey;
  const isAdmin = perspectiveId === "admin";
  const perspective = isAdmin ? "Master Admin" : "Developer";
  const owner = groupId === "admin" ? "Master Admin" : "Shared workflow owners";
  const purpose = isAdmin
    ? groupId === "admin"
      ? `Govern the ${workflow.name} workflow by maintaining authorized project state, resources, access, and operational decisions.`
      : `Handle the Master Admin responsibilities and governance checkpoints in the shared ${workflow.name} workflow.`
    : groupId === "admin"
      ? `Design, implement, integrate, and verify the technical support required by ${workflow.name} without bypassing Admin governance.`
      : `Implement and maintain the technical handoff and integration behavior for ${workflow.name} across its participating owners.`;
  const trigger = isAdmin
    ? groupId === "admin"
      ? `An authorized Admin action, configuration need, operational signal, or governance request starts ${workflow.name}.`
      : `A shared workflow raises a provisioning, approval, access, review, or governance action for Master Admin.`
    : groupId === "admin"
      ? `A technical requirement, defect, integration gap, or approved change is identified in ${workflow.name}.`
      : `A shared handoff requires a UI, service, integration, data-contract, or recovery implementation.`;
  const inputs = isAdmin
    ? ["Authorized request or operational trigger and its owner", "Current project records, configuration, resource and permission context", "Risk, impact, approval scope, and relevant audit history"]
    : ["Workflow purpose, user journey, and acceptance criteria", "Existing routes, components, APIs, services, data contracts, and integrations", "Permission rules, failure cases, dependencies, and test evidence"];
  const decisions = isAdmin
    ? ["Is the requested action within the Admin authority and scope?", "What records, resources, permissions, or approvals need attention?", "Can the change be safely applied, or must it remain pending/rejected?"]
    : ["Can existing components, APIs, and data contracts be reused?", "What is the smallest safe implementation that satisfies the workflow?", "Which loading, empty, denied, failure, retry, and recovery paths must be handled?"];
  const outputs = isAdmin
    ? ["Updated governed record, resource/configuration state, or recorded decision", "Availability, approval, access, or handoff status for dependent workflows", "Audit context, unresolved gaps, and next responsible action"]
    : ["Implemented UI/service/integration behavior or a documented technical gap", "Validation results, test evidence, and known limitations", "Release-ready handoff or a clear blocker for the responsible owner"];
  const dependencies = isAdmin
    ? ["Role and permission policy for the requested action", "Relevant project records, provider/resource catalogues, and system configuration", "Approval, audit, and monitoring workflows where applicable"]
    : ["Existing frontend routes, shared components, and application architecture", "Existing backend APIs/services and database contracts where required", "Test environment, integration credentials/scopes, and acceptance criteria"];
  const completion = isAdmin
    ? "The authorized Admin action is completed and validated, or its pending/rejected/cancelled state and reason are clearly recorded; unrelated data remains unchanged."
    : "The required technical path is implemented or explicitly marked blocked, relevant checks are recorded, and no unsupported runtime capability is claimed.";
  return {
    perspective,
    purpose,
    trigger,
    inputs,
    decisions,
    outputs,
    dependencies,
    completion,
    stages,
    role: isAdmin
      ? "Owns governance, configuration, resource provisioning, permissions, and protected decisions."
      : "Owns technical analysis, implementation, integration, error handling, and verification evidence.",
    impact: isAdmin
      ? "May change authorized project records, configuration, resource readiness, approval state, or downstream availability."
      : "May change application code and workflow behavior; API/data changes are made only when required and explicitly verified.",
    owner,
  };
};

const PERSPECTIVE_DETAILS = [
  { id: "admin", title: "Master Admin", color: "blue" },
  { id: "developer", title: "Developer", color: "emerald" },
  { id: "aether", title: "Aether AI", color: "violet" },
];

const DEVELOPER_STEPS = [
  "Workflow brief: purpose, owner, trigger, inputs, and outcomes",
  "UI and route map: entry points, screens, navigation, and permission gates",
  "Frontend map: pages, components, state, and UI states",
  "Backend map: routes, services, repositories, and adapters (where present)",
  "Data map: existing records, relationships, ownership, and lifecycle",
  "Integration map: contracts, providers, tools, events, and dependencies",
  "Validation map: acceptance criteria, tests, and evidence",
  "Gap and risk review: existing, partial, missing, unverified, or not applicable",
];

const PIPELINE = [
  "User Request", "Chat & Intake", "Understanding", "Analysis & Decomposition",
  "Dependency Queue", "Execution Planning", "Ability Routing", "Resource Discovery",
  "Resource Readiness", "Execution", "Quality Gate", "Evidence Verification", "Result Delivery",
];


const NETWORK_EDGES = [
  ["chat-assistant", "task-intake", "H01"],
  ["task-intake", "task-analysis-decomposition", "H02"],
  ["task-analysis-decomposition", "execution-planning", "H03"],
  ["execution-planning", "resource-discovery", "H04"],
  ["resource-resolution", "resource-collection", "H05"],
  ["resource-collection", "resource-resolution", "H06"],
  ["classification-management", "task-intake", "H07"],
  ["provider-model-lifecycle", "resource-discovery", "H08"],
  ["task-execution", "output-quality", "H09"],
  ["output-quality", "execution-verification", "H10"],
  ["execution-verification", "result-delivery", "H11"],
  ["execution-learning", "self-improvement", "H12"],
  ["ai-evaluation", "self-improvement", "H12"],
  ["self-improvement", "approval-governance", "H13"],
  ["identity-access", "task-intake", "H14"],
  ["audit-activity", "approval-governance", "H15"],
  ["storage-file-attachments", "chat-assistant", "H16"],
  ["knowledge-acquisition", "research", "H17"],
  ["knowledge-store", "task-intake", "H17"],
  ["diagnostics", "task-execution", "H18"],
  ["task-dependencies-queue", "execution-planning", "D01"],
  ["execution-planning", "ability-routing", "D02"],
  ["ability-routing", "task-execution", "D03"],
  ["task-execution", "execution-learning", "D04"],
  ["provider-setup", "provider-model-lifecycle", "A01"],
  ["plugin-integration", "tool-usage", "A02"],
  ["system-monitoring", "diagnostics", "A03"],
  ["feature-management", "ai-profile-configuration", "A04"],
  ["admin-settings", "security-management", "A05"],
  ["software-development", "advanced-aether", "D05"],
  ["chat-assistant", "universal-input-intake", "IO01"],
  ["universal-input-intake", "input-normalization", "IO02"],
  ["input-normalization", "model-capability-negotiation", "IO03"],
  ["model-capability-negotiation", "provider-request-adaptation", "IO04"],
  ["provider-request-adaptation", "output-normalization", "IO05"],
  ["output-normalization", "multimodal-output-delivery", "IO06"],
  ["ai-capability-registry", "model-capability-negotiation", "IO07"],
  ["ai-format-compatibility", "cross-modal-processing", "IO08"],
  ["ai-io-contract", "provider-request-adaptation", "IO09"],
  ["cross-modal-processing", "input-normalization", "IO10"],
  ["multimodal-output-delivery", "result-delivery", "IO11"],
];

const HANDOFFS = [
  "Chat → Task Intake → Analysis → Planning",
  "Planning → Resource Discovery → Resource Readiness",
  "Missing resource → Shared Request → Master Admin → Aether readiness re-check",
  "Admin classifications → permitted task context for Aether",
  "Provider setup & model lifecycle → capability availability for Aether",
  "Execution → Quality Gate → Verification → Result Delivery",
  "Learning & Evaluation → Evolution Proposal → Admin Review → Manual Deployment",
  "Input Intake → Normalization → Capability Negotiation → Provider Adaptation → Output Normalization → Multimodal Delivery",
  "Admin Capability Registry & Format Policy → Aether Model Selection and Conversion Decisions",
  "Developer Canonical I/O Contract & Adapter Tests → Shared Provider Compatibility",
];

export default function WorkflowManagementPage() {
  const [selectedPerspective, setSelectedPerspective] = useState("complete");
  const [expandedWorkflows, setExpandedWorkflows] = useState([]);
  const [expandedGroups, setExpandedGroups] = useState([]);
  const [showPipeline, setShowPipeline] = useState(false);
  const [showHandoffs, setShowHandoffs] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("list");
  const [selectedNode, setSelectedNode] = useState("chat-assistant");
  const [completedSteps, setCompletedSteps] = useState({});
  const [progressExpanded, setProgressExpanded] = useState(["chat-assistant"]);
  const [activeImprovement, setActiveImprovement] = useState("dependencies");
  const [relationshipWorkflowId, setRelationshipWorkflowId] = useState("chat-assistant");
  const [workflowPerspective, setWorkflowPerspective] = useState("admin");

  const activePerspective = PERSPECTIVES.find((item) => item.id === selectedPerspective) ?? PERSPECTIVES[0];
  const activeWorkflowPerspective = selectedPerspective === "complete" ? workflowPerspective : selectedPerspective;
  const visibleGroups = useMemo(() => {
    let groups = GROUPS;
    if (selectedPerspective === "aether") groups = GROUPS.filter((group) => group.id === "aether" || group.id === "shared");
    if (selectedPerspective === "admin") groups = GROUPS.filter((group) => group.id === "admin" || group.id === "shared");
    if (selectedPerspective === "developer") groups = GROUPS;
    const term = search.trim().toLowerCase();
    if (!term) return groups;
    return groups.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.name.toLowerCase().includes(term) || item.id.includes(term) || item.journey.join(" ").toLowerCase().includes(term)),
    })).filter((group) => group.items.length > 0);
  }, [selectedPerspective, search]);

  const totalVisible = visibleGroups.reduce((sum, group) => sum + group.items.length, 0);
  const toggleValue = (setter, values, value) => setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  return (
    <AdminPageContainer>
      <PageHeader title="Project Mapping & Relationships" description="Explore all project workflows, their micro-steps, ownership, and cross-workflow connections." />

      <section className="mt-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Select Perspective</h2>
            <p className="mt-1 text-sm text-muted-foreground">Each perspective shows its owned workflows and the shared handoffs it depends on.</p>
          </div>
          <span className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">4 perspectives · 53 workflows</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {PERSPECTIVES.map((perspective) => {
            const isSelected = selectedPerspective === perspective.id;
            return (
              <button key={perspective.id} type="button" onClick={() => setSelectedPerspective(perspective.id)} aria-pressed={isSelected}
                className={["rounded-lg border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2", isSelected ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/25" : "border-border bg-card hover:border-emerald-500/60 hover:bg-muted/40"].join(" ")}>
                <div className="flex items-center gap-2">
                  <span className={["text-[10px] font-semibold", isSelected ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"].join(" ")}>{perspective.marker}</span>
                  <h3 className="text-xs font-semibold text-foreground">{perspective.title}</h3>
                  {isSelected && <span className="text-[10px] text-emerald-700 dark:text-emerald-400">Selected</span>}
                </div>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{perspective.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/30 px-3 py-2">
          <p className="text-xs leading-5 text-muted-foreground">{activePerspective.description}</p>
          <span className="shrink-0 text-[11px] font-medium text-foreground">{totalVisible} workflows</span>
        </div>
      </section>


      <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Architecture View</h2>
            <p className="mt-1 text-sm text-muted-foreground">Switch between the connected workflow network and the arranged workflow catalogue.</p>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
            <button type="button" onClick={() => setViewMode("network")} aria-pressed={viewMode === "network"} className={["rounded-md px-3 py-2 text-xs font-medium transition", viewMode === "network" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"].join(" ")}>Network View</button>
            <button type="button" onClick={() => setViewMode("list")} aria-pressed={viewMode === "list"} className={["rounded-md px-3 py-2 text-xs font-medium transition", viewMode === "list" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"].join(" ")}>Arranged View</button>
            <button type="button" onClick={() => setViewMode("progress")} aria-pressed={viewMode === "progress"} className={["rounded-md px-3 py-2 text-xs font-medium transition", viewMode === "progress" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"].join(" ")}>Progress View</button>
          </div>
        </div>

        {viewMode === "network" && (() => {
          const laneX = { aether: 190, shared: 570, admin: 950 };
          const laneWidth = 310;
          const rowGap = 62;
          const top = 92;
          const nodePositions = new Map();
          GROUPS.forEach((group) => group.items.forEach((item, index) => {
            nodePositions.set(item.id, { x: laneX[group.id], y: top + index * rowGap, group: group.id, item });
          }));
          const graphHeight = top + Math.max(...GROUPS.map((group) => group.items.length)) * rowGap + 40;
          const visibleIds = new Set(visibleGroups.flatMap((group) => group.items.map((item) => item.id)));
          const visibleEdges = NETWORK_EDGES.filter(([from, to]) => visibleIds.has(from) && visibleIds.has(to));
          const activeNode = [...GROUPS.flatMap((group) => group.items)].find((item) => item.id === selectedNode);
          const groupColors = { aether: "#0f9f6e", shared: "#64748b", admin: "#2563eb" };
          return (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
                <span className="text-xs font-medium text-muted-foreground">{visibleIds.size} workflow nodes</span>
                <span className="text-xs text-muted-foreground">{visibleEdges.length} mapped connections</span>
                <div className="ml-auto flex flex-wrap gap-3">
                  {GROUPS.map((group) => <span key={group.id} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: groupColors[group.id] }} />{group.title.replace(" Workflows", "").replace(" & Handoffs", "")}</span>)}
                </div>
              </div>
              <div className="max-h-[720px] overflow-auto bg-[radial-gradient(circle_at_1px_1px,hsl(var(--border))_1px,transparent_0)] [background-size:22px_22px]">
                <svg viewBox={`0 0 1140 ${graphHeight}`} className="block min-w-[900px] w-full" role="img" aria-label="Connected map of project workflows">
                  <defs>
                    <marker id="workflow-network-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#94a3b8" /></marker>
                  </defs>
                  {GROUPS.filter((group) => visibleGroups.some((visible) => visible.id === group.id)).map((group) => (
                    <g key={group.id}>
                      <rect x={laneX[group.id] - laneWidth / 2} y="18" width={laneWidth} height={graphHeight - 34} rx="16" fill="currentColor" opacity="0.025" />
                      <text x={laneX[group.id]} y="48" textAnchor="middle" fill="currentColor" fontSize="14" fontWeight="700">{group.title}</text>
                      <text x={laneX[group.id]} y="67" textAnchor="middle" fill="currentColor" opacity="0.55" fontSize="10">{group.items.length} workflows</text>
                    </g>
                  ))}
                  {visibleEdges.map(([from, to, label], index) => {
                    const a = nodePositions.get(from);
                    const b = nodePositions.get(to);
                    if (!a || !b) return null;
                    const startX = a.x + (b.x > a.x ? 145 : b.x < a.x ? -145 : 0);
                    const endX = b.x + (a.x > b.x ? 145 : a.x < b.x ? -145 : 0);
                    const bend = Math.max(28, Math.abs(endX - startX) * 0.38);
                    const control1 = startX + (endX >= startX ? bend : -bend);
                    const control2 = endX - (endX >= startX ? bend : -bend);
                    const path = `M ${startX} ${a.y} C ${control1} ${a.y}, ${control2} ${b.y}, ${endX} ${b.y}`;
                    return <g key={`${from}-${to}-${index}`}><path d={path} fill="none" stroke="#94a3b8" strokeWidth="1.5" opacity="0.68" markerEnd="url(#workflow-network-arrow)" /><text x={(startX + endX) / 2} y={(a.y + b.y) / 2 - 5} fill="currentColor" opacity="0.62" fontSize="9" textAnchor="middle">{label}</text></g>;
                  })}
                  {visibleGroups.flatMap((group) => group.items.map((item) => {
                    const point = nodePositions.get(item.id);
                    const selected = selectedNode === item.id;
                    return (
                      <g key={item.id} role="button" tabIndex="0" aria-label={item.name} onClick={() => setSelectedNode(item.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedNode(item.id); }} style={{ cursor: "pointer" }}>
                        <rect x={point.x - 145} y={point.y - 19} width="290" height="38" rx="9" fill={selected ? groupColors[group.id] : "hsl(var(--card))"} stroke={groupColors[group.id]} strokeWidth={selected ? 2.5 : 1.2} />
                        <text x={point.x} y={point.y + 4} textAnchor="middle" fontSize="10.5" fontWeight={selected ? "700" : "500"} fill={selected ? "#ffffff" : "currentColor"}>{item.name.length > 39 ? item.name.slice(0, 36) + "…" : item.name}</text>
                      </g>
                    );
                  }))}
                </svg>
              </div>
              <div className="border-t border-border bg-muted/20 p-4">
                {activeNode && visibleIds.has(activeNode.id) ? (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Selected workflow</p>
                      <h3 className="mt-1 text-sm font-semibold text-foreground">{activeNode.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{activeNode.id} · {activeNode.journey.length} micro-flow stages</p>
                      <p className="mt-2 text-xs leading-5 text-foreground">{activeNode.journey.join(" → ")}</p>
                    </div>
                    <button type="button" onClick={() => { setViewMode("list"); setExpandedWorkflows((current) => current.includes(activeNode.id) ? current : [...current, activeNode.id]); }} className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted">Open workflow details</button>
                  </div>
                ) : <p className="text-xs text-muted-foreground">Select a workflow node to inspect its micro-flow.</p>}
              </div>
            </div>
          );
        })()}
      </section>

      {viewMode === "progress" && <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Workflow Completion Progress</h2>
            <p className="mt-1 text-sm text-muted-foreground">Track every workflow and each micro-flow stage, filtered by the selected perspective.</p>
          </div>
          <label className="w-full sm:w-72">
            <span className="sr-only">Search workflows</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workflows or steps…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20" />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Visible workflows</p><p className="mt-1 text-2xl font-semibold text-foreground">{totalVisible}</p></div>
          <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Completed micro-steps</p><p className="mt-1 text-2xl font-semibold text-foreground">{visibleGroups.reduce((sum, group) => sum + group.items.reduce((n, item) => n + item.journey.filter((_, index) => completedSteps[item.id + ":" + index]).length, 0), 0)}</p></div>
          <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Total micro-steps</p><p className="mt-1 text-2xl font-semibold text-foreground">{visibleGroups.reduce((sum, group) => sum + group.items.reduce((n, item) => n + item.journey.length, 0), 0)}</p></div>
        </div>
        {visibleGroups.map((group) => (
          <div key={group.id} className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <div><h3 className="text-sm font-semibold text-foreground">{group.title}</h3><p className="mt-1 text-xs text-muted-foreground">{group.description}</p></div>
              <span className="text-xs text-muted-foreground">{group.items.length} workflows</span>
            </div>
            <div className="space-y-2 p-3 sm:p-4">
              {group.items.map((workflow) => {
                const done = workflow.journey.filter((_, index) => completedSteps[workflow.id + ":" + index]).length;
                const percent = Math.round((done / workflow.journey.length) * 100);
                const isOpen = progressExpanded.includes(workflow.id);
                return (
                  <article key={workflow.id} className="rounded-lg border border-border">
                    <button type="button" onClick={() => toggleValue(setProgressExpanded, progressExpanded, workflow.id)} aria-expanded={isOpen} className="w-full p-3 text-left hover:bg-muted/30">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">{workflow.name}</span>
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{done}/{workflow.journey.length} · {percent}%</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: percent + "%" }} /></div>
                      <div className="mt-2 flex items-center justify-between gap-2"><span className="text-[11px] text-muted-foreground">{percent === 100 ? "All stages completed" : done === 0 ? "Not started" : "In progress"}</span><span className="text-xs text-muted-foreground">{isOpen ? "Hide stages −" : "Show stages +"}</span></div>
                    </button>
                    {isOpen && <ol className="space-y-2 border-t border-border bg-muted/20 p-3">
                      {workflow.journey.map((step, index) => {
                        const key = workflow.id + ":" + index;
                        return <li key={key} className="flex items-start gap-3 rounded-md bg-background p-2.5">
                          <input type="checkbox" checked={Boolean(completedSteps[key])} onChange={(event) => setCompletedSteps((current) => ({ ...current, [key]: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                          <span className={["text-xs leading-5", completedSteps[key] ? "text-muted-foreground line-through" : "text-foreground"].join(" ")}>{String(index + 1).padStart(2, "0")} · {step}</span>
                        </li>;
                      })}
                    </ol>}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
        {visibleGroups.length === 0 && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No workflows match this search.</div>}
        <p className="text-xs leading-5 text-muted-foreground">Progress view is currently a frontend-only planning tracker. Checkmarks are temporary in-page state and reset on refresh; they do not represent verified implementation or persist to the database.</p>
      </section>}

      {viewMode === "list" && <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Project Workflow Architecture</h2>
            <p className="mt-1 text-sm text-muted-foreground">Project → Perspective → Workflow Group → Workflow → Micro-flow → Handoff</p>
          </div>
          <label className="w-full sm:w-72">
            <span className="sr-only">Search workflows</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workflows or steps…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20" />
          </label>
        </div>

        {selectedPerspective === "complete" && (
          <div className="rounded-xl border border-border bg-card p-4">
            <button type="button" onClick={() => setShowPipeline(!showPipeline)} aria-expanded={showPipeline} className="flex w-full items-center justify-between text-left">
              <div><h3 className="text-sm font-semibold text-foreground">End-to-End Project Pipeline</h3><p className="mt-1 text-xs text-muted-foreground">The main Aether task journey from request to verified result.</p></div>
              <span className="text-sm text-muted-foreground">{showPipeline ? "−" : "+"}</span>
            </button>
            {showPipeline && <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE.map((step, index) => <li key={step} className="flex items-center gap-3 rounded-lg bg-muted/40 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{String(index + 1).padStart(2, "0")}</span>
                <span className="text-xs font-medium text-foreground">{step}</span>
              </li>)}
            </ol>}
          </div>
        )}

        {visibleGroups.map((group, groupIndex) => {
          const isGroupOpen = search.trim() || expandedGroups.includes(group.id);
          return (
            <div key={group.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <button type="button" onClick={() => toggleValue(setExpandedGroups, expandedGroups, group.id)} aria-expanded={Boolean(isGroupOpen)} className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/30">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-muted-foreground">0{groupIndex + 1}</span>
                  <div><h3 className="text-sm font-semibold text-foreground">{group.title}</h3><p className="mt-1 text-xs text-muted-foreground">{group.description}</p></div>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{group.items.length} workflows</span>
              </button>
              {isGroupOpen && <div className="space-y-2 border-t border-border p-3 sm:p-4">
                {group.items.map((workflow, workflowIndex) => {
                  const isWorkflowOpen = expandedWorkflows.includes(workflow.id);
                  return (
                    <article key={workflow.id} className="rounded-lg border border-border">
                      <button type="button" onClick={() => toggleValue(setExpandedWorkflows, expandedWorkflows, workflow.id)} aria-expanded={isWorkflowOpen} className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/30">
                        <span className="w-7 shrink-0 text-[11px] font-semibold tabular-nums text-muted-foreground">{String(workflowIndex + 1).padStart(2, "0")}</span>
                        <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-foreground">{workflow.name}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{workflow.id}</span></span>
                        <span className="text-muted-foreground">{isWorkflowOpen ? "−" : "+"}</span>
                      </button>
                      {isWorkflowOpen && <div className="border-t border-border bg-muted/20 p-3 sm:p-4">
                        <div className="mb-4 space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">How to perform this workflow</p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">Choose a perspective to see its process, responsibilities, and expected changes.</p>
                          </div>
                          {selectedPerspective === "complete" && <div className="flex flex-wrap gap-2" role="tablist" aria-label="Workflow perspectives">
                            {PERSPECTIVE_DETAILS.map((item) => <button key={item.id} type="button" role="tab" aria-selected={activeWorkflowPerspective === item.id} onClick={() => setWorkflowPerspective(item.id)} className={["rounded-lg border px-3 py-2 text-xs font-medium transition", activeWorkflowPerspective === item.id ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-border bg-background text-muted-foreground hover:bg-muted/40"].join(" ")}>{item.title}</button>)}
                          </div>}
                          <div className="grid grid-cols-1 gap-3">
                            {PERSPECTIVE_DETAILS.filter((item) => item.id === activeWorkflowPerspective).map((perspective) => {
                              const detail = getPerspectiveProcess(workflow, perspective.id);
                              const borderTone = perspective.id === "admin" ? "border-blue-500/30" : perspective.id === "developer" ? "border-emerald-500/30" : "border-violet-500/30";
                              return (
                                <section key={perspective.id} className={["rounded-lg border bg-background p-3", borderTone].join(" ")}>
                                  <h4 className="text-sm font-semibold text-foreground">{perspective.title}</h4>
                                  <p className="mt-1 text-xs font-medium text-muted-foreground">{detail.title}</p>
                                  <p className="mt-4 text-xs font-semibold text-foreground">Process to perform</p>
                                  <ol className="mt-2 space-y-2">
                                    {detail.steps.map((step, index) => <li key={index} className="flex items-start gap-2">
                                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                                      <span className="text-xs leading-5 text-muted-foreground">{step}</span>
                                    </li>)}
                                  </ol>
                                  <div className="mt-4 rounded-md bg-muted/40 p-3">
                                    <p className="text-xs font-semibold text-foreground">What changes because of this?</p>
                                    <ul className="mt-2 space-y-2">
                                      {detail.changes.map((change, index) => <li key={index} className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="mt-1 text-emerald-600">•</span><span>{change}</span></li>)}
                                    </ul>
                                  </div>
                                  <div className="mt-3 border-t border-border pt-3">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Expected outcome</p>
                                    <p className="mt-1 text-xs leading-5 text-foreground">{detail.result}</p>
                                  </div>
                                </section>
                              );
                            })}
                          </div>
                        </div>
                        {group.id === "aether" && activeWorkflowPerspective === "aether" && (() => {
                          const explanation = AETHER_FLOW_EXPLANATIONS[workflow.id];
                          if (!explanation) return null;
                          const sections = [
                            ["When this flow starts", [explanation.trigger]],
                            ["Required inputs", explanation.inputs],
                            ["AI decisions", explanation.decisions],
                            ["Outputs produced", explanation.outputs],
                            ["Dependencies", explanation.dependencies],
                            ["Completion criteria", [explanation.completion]],
                          ];
                          return (
                            <section className="mb-4 rounded-xl border border-violet-500/30 bg-background p-3 sm:p-4">
                              <div className="mb-3">
                                <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">Aether AI · Flow explanation</p>
                                <h4 className="mt-1 text-sm font-semibold text-foreground">{workflow.name}</h4>
                                <p className="mt-1 text-xs leading-5 text-muted-foreground">{explanation.purpose}</p>
                              </div>
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {sections.map(([title, items]) => (
                                  <div key={title} className="rounded-lg border border-border bg-muted/20 p-3">
                                    <h5 className="text-xs font-semibold text-foreground">{title}</h5>
                                    <ul className="mt-2 space-y-2">
                                      {items.map((item, index) => <li key={index} className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="mt-0.5 text-violet-600 dark:text-violet-400">•</span><span>{item}</span></li>)}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                              <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Design-level flow specification. Actual runtime behavior, APIs, resource contracts, and persistence must be verified separately before implementation.</p>
                            </section>
                          );
                        })()}
                        {group.id !== "aether" && (activeWorkflowPerspective === "admin" || activeWorkflowPerspective === "developer") && (
                          <section className="mb-4 space-y-3">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-foreground">Perspective flow explanations</p>
                              <p className="mt-1 text-xs leading-5 text-muted-foreground">Detailed Master Admin and Developer explanations for this workflow, based on its own journey stages.</p>
                            </div>
                            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                              {[activeWorkflowPerspective].filter((perspectiveId) => perspectiveId === "admin" || perspectiveId === "developer").map((perspectiveId) => {
                                const detail = getAdminDeveloperFlowExplanation(workflow, group.id, perspectiveId);
                                const tone = perspectiveId === "admin" ? "border-blue-500/30" : "border-emerald-500/30";
                                const sections = [
                                  ["When this flow starts", [detail.trigger]],
                                  ["Required inputs", detail.inputs],
                                  ["Decisions & controls", detail.decisions],
                                  ["Outputs produced", detail.outputs],
                                  ["Dependencies", detail.dependencies],
                                  ["Completion criteria", [detail.completion]],
                                ];
                                return (
                                  <section key={perspectiveId} className={["rounded-xl border bg-background p-3 sm:p-4", tone].join(" ")}>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{detail.perspective} · Flow explanation</p>
                                    <h4 className="mt-1 text-sm font-semibold text-foreground">{workflow.name}</h4>
                                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{detail.purpose}</p>
                                    <div className="mt-3 rounded-lg bg-muted/30 p-3">
                                      <p className="text-xs font-semibold text-foreground">Perspective responsibility</p>
                                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{detail.role}</p>
                                      <p className="mt-2 text-xs leading-5 text-muted-foreground"><strong>Potential impact:</strong> {detail.impact}</p>
                                    </div>
                                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                      {sections.map(([title, items]) => (
                                        <div key={title} className="rounded-lg border border-border p-3">
                                          <h5 className="text-xs font-semibold text-foreground">{title}</h5>
                                          <ul className="mt-2 space-y-1.5">
                                            {items.map((item, index) => <li key={index} className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="mt-0.5">•</span><span>{item}</span></li>)}
                                          </ul>
                                        </div>
                                      ))}
                                    </div>
                                    <div className="mt-3 rounded-lg border border-dashed border-border p-3">
                                      <p className="text-xs font-semibold text-foreground">Workflow-specific stages</p>
                                      <ol className="mt-2 space-y-1.5">
                                        {detail.stages.map((stage, index) => <li key={index} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="font-semibold tabular-nums">{String(index + 1).padStart(2, "0")}</span><span>{stage}</span></li>)}
                                      </ol>
                                    </div>
                                  </section>
                                );
                              })}
                            </div>
                            <p className="text-[10px] leading-4 text-muted-foreground">Design-level explanation, not a claim that these operations are already implemented. Verify actual permissions, routes, APIs, data contracts, and runtime behavior during implementation.</p>
                          </section>
                        )}
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Workflow micro-flow</p>
                        <ol className="flex flex-col gap-2">
                          {workflow.journey.map((step, index) => <li key={step} className="flex items-start gap-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-600/40 bg-background text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">{String(index + 1).padStart(2, "0")}</span>
                            <span className="pt-1 text-xs leading-5 text-foreground">{step}</span>
                          </li>)}
                        </ol>
                        {activeWorkflowPerspective === "developer" && <div className="mt-4">
                          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Developer implementation checklist</p>
                          <ol className="grid grid-cols-1 gap-2 md:grid-cols-2">
                            {DEVELOPER_STEPS.map((step, index) => <li key={step} className="flex gap-2 rounded-md bg-background p-2.5"><span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{String(index + 1).padStart(2, "0")}</span><span className="text-xs leading-5 text-foreground">{step}</span></li>)}
                          </ol>
                        </div>}
                        <div className="mt-3 rounded-md border border-dashed border-border px-3 py-2 text-[11px] leading-5 text-muted-foreground">Connected workflow relationships are shown in the shared handoff map below. This is a design map; runtime status and implementation evidence are not assumed.</div>
                      </div>}
                    </article>
                  );
                })}
              </div>}
            </div>
          );
        })}
        {visibleGroups.length === 0 && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No workflows match this search.</div>}
      </section>}

      {viewMode === "list" && <section className="mt-7 rounded-xl border border-border bg-card p-4 sm:p-5">
        <button type="button" onClick={() => setShowHandoffs(!showHandoffs)} aria-expanded={showHandoffs} className="flex w-full items-center justify-between text-left">
          <div><h2 className="text-base font-semibold text-foreground">Relationships & Design Tools</h2><p className="mt-1 text-xs text-muted-foreground">Connections, ownership, dependencies, inputs/outputs, exceptions, and validation.</p></div>
          <span className="text-sm text-muted-foreground">{showHandoffs ? "−" : "+"}</span>
        </button>
        {showHandoffs && <ol className="mt-4 space-y-2">
          {HANDOFFS.map((handoff, index) => <li key={handoff} className="flex items-start gap-3 rounded-lg bg-muted/40 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{String(index + 1).padStart(2, "0")}</span>
            <span className="pt-1 text-xs leading-5 text-foreground">{handoff}</span>
          </li>)}
        </ol>}
      </section>}


      {viewMode === "list" && showHandoffs && <section className="mt-7 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Workflow Relationship & Execution Design</h2>
          <p className="mt-1 text-sm text-muted-foreground">Six connected design layers explain dependencies, ownership, information movement, exceptions, impact, and completion conditions.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Workflow design improvements">
          {[
            ["dependencies", "01 · Dependencies"],
            ["handoffs", "02 · Responsibilities"],
            ["io", "03 · Inputs & Outputs"],
            ["exceptions", "04 · Decisions & Exceptions"],
            ["impact", "05 · Relationship Impact"],
            ["validation", "06 · Completion Criteria"],
          ].map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={activeImprovement === id} onClick={() => setActiveImprovement(id)} className={["rounded-lg border px-3 py-2 text-xs font-medium transition", activeImprovement === id ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-border bg-card text-muted-foreground hover:bg-muted/40"].join(" ")}>{label}</button>)}
        </div>
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="relationship-workflow">Selected workflow</label>
            <select id="relationship-workflow" value={relationshipWorkflowId} onChange={(event) => setRelationshipWorkflowId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
              {GROUPS.flatMap((group) => group.items.map((item) => <option key={item.id} value={item.id}>{group.title.replace(" Workflows", "").replace(" & Handoffs", "")} · {item.name}</option>))}
            </select>
          </div>
          {(() => {
            const allWorkflows = GROUPS.flatMap((group) => group.items.map((item) => ({ ...item, groupId: group.id, groupTitle: group.title })));
            const selectedWorkflow = allWorkflows.find((item) => item.id === relationshipWorkflowId) ?? allWorkflows[0];
            const incoming = NETWORK_EDGES.filter(([, to]) => to === selectedWorkflow.id).map(([from, , code]) => ({ workflow: allWorkflows.find((item) => item.id === from), code }));
            const outgoing = NETWORK_EDGES.filter(([from]) => from === selectedWorkflow.id).map(([, to, code]) => ({ workflow: allWorkflows.find((item) => item.id === to), code }));
            const related = [...incoming.map((item) => item.workflow), ...outgoing.map((item) => item.workflow)].filter(Boolean);
            const owner = selectedWorkflow.groupId === "aether" ? "Aether AI" : selectedWorkflow.groupId === "admin" ? "Master Admin" : "Shared ownership: Aether AI / Master Admin / Developer as applicable";
            const inputs = selectedWorkflow.groupId === "admin"
              ? ["Admin-authorized request or operational trigger", "Current project records, classifications, and configuration", "Permission scope, constraints, and relevant audit context"]
              : selectedWorkflow.groupId === "shared"
                ? ["Initiating workflow state and handoff payload", "Receiving perspective's permissions and required context", "Resource, approval, or integration readiness information"]
                : ["User request, task goal, and acceptance expectations", "Relevant conversation, files, classifications, and prior context", "Available abilities, assigned resources, and execution constraints"];
            const outputs = selectedWorkflow.groupId === "admin"
              ? ["Updated governed record, configuration, or decision state", "Availability / permission outcome for dependent workflows", "Audit evidence and any pending or rejected decision"]
              : selectedWorkflow.groupId === "shared"
                ? ["Accepted, rejected, pending, or completed handoff state", "Context and responsibility transferred to the receiving owner", "Re-check signal or resolution details for the initiating workflow"]
                : ["Task plan, execution result, or deliverable artifact", "Validation evidence, limitations, and task status", "Admin handoff when a required resource or authority is unavailable"];
            const scenarios = [
              { title: "Required input is missing", signal: "A mandatory field, file, context item, or linked record is unavailable.", action: "Pause the dependent step, identify the exact missing input, and route a request to its responsible owner.", recovery: "Resume from the blocked step after the input is supplied and validated." },
              { title: "Permission or approval is denied", signal: "The actor does not have the required role or protected-change approval.", action: "Do not bypass the control; preserve the current state and show the reason plus authorized next action.", recovery: "Request approval or an authorized actor; retry only after access is confirmed." },
              { title: "Resource or integration is unavailable", signal: "A required model, provider, utility, tool, setup, or external connection is not ready.", action: "Mark the dependent operation blocked and create the appropriate Admin resource handoff; do not silently substitute.", recovery: "Re-check readiness after Admin marks the request done, then continue." },
              { title: "Validation or execution fails", signal: "Output does not satisfy acceptance criteria, or an operation returns an error.", action: "Capture error context and evidence; classify as retryable, correctable, or terminal.", recovery: "Correct the cause, retry safely where permitted, or deliver a partial / failed result with limitations." },
              { title: "Downstream workflow is affected", signal: "A related workflow cannot continue because its prerequisite changed or failed.", action: "Identify affected connections, notify the receiving owner, and prevent stale state from being treated as ready.", recovery: "Revalidate the dependency and release the downstream workflow when its conditions pass." },
            ];
            const checks = [
              "The workflow trigger, owner, scope, and intended outcome are explicit.",
              "Required inputs are present, valid, and traceable to their source.",
              "Permissions, approvals, and resource readiness are satisfied.",
              "All defined workflow stages have a recorded outcome; skipped stages have a reason.",
              "Output meets the stated acceptance criteria and has supporting evidence.",
              "Downstream handoffs are accepted or clearly marked pending / blocked.",
              "Errors, limitations, and remaining actions are visible; no success is claimed without evidence.",
              "Protected configuration and unrelated records remain unchanged unless explicitly authorized.",
            ];
            return (
              <div>
                {activeImprovement === "dependencies" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Workflow Dependency Explorer</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Select any workflow above to inspect its mapped prerequisites and downstream dependants.</p></div>
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs font-semibold text-foreground">Prerequisites · flows into this workflow</p>{incoming.length ? <ul className="mt-3 space-y-2">{incoming.map(({ workflow, code }) => <li key={code} className="rounded-md bg-background p-2.5"><p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">{code} · prerequisite</p><p className="mt-1 text-xs font-medium text-foreground">{workflow?.name ?? "Unmapped workflow"}</p><p className="mt-1 text-[11px] text-muted-foreground">{workflow?.groupTitle}</p></li>)}</ul> : <p className="mt-3 text-xs text-muted-foreground">No incoming dependency is mapped for this workflow.</p>}</div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs font-semibold text-foreground">Downstream · workflows this can unlock</p>{outgoing.length ? <ul className="mt-3 space-y-2">{outgoing.map(({ workflow, code }) => <li key={code} className="rounded-md bg-background p-2.5"><p className="text-[10px] font-semibold text-blue-700 dark:text-blue-400">{code} · downstream</p><p className="mt-1 text-xs font-medium text-foreground">{workflow?.name ?? "Unmapped workflow"}</p><p className="mt-1 text-[11px] text-muted-foreground">{workflow?.groupTitle}</p></li>)}</ul> : <p className="mt-3 text-xs text-muted-foreground">No downstream dependency is mapped for this workflow.</p>}</div>
                  </div>
                  <p className="text-[11px] leading-5 text-muted-foreground">Dependency direction follows the curated NETWORK_EDGES map. An absent edge means “not currently mapped”, not proof that no dependency exists.</p>
                </div>}
                {activeImprovement === "handoffs" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Responsibility & Handoff Map</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Clarifies who owns the work, who receives it, and what the handoff should contain.</p></div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Primary owner</p><p className="mt-1 text-sm font-semibold text-foreground">{owner}</p><p className="mt-1 text-xs text-muted-foreground">{selectedWorkflow.groupTitle} · {selectedWorkflow.name}</p></div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {[{name:"Master Admin",role:"Owns project records, resource provisioning, permissions, approvals, and protected governance decisions.",handoff:"Receives missing-resource, access, configuration, or approval requests."},{name:"Developer",role:"Owns technical design and implementation, integration contracts, error handling, and verification evidence.",handoff:"Receives implementation gaps, defects, and required technical changes."},{name:"Aether AI",role:"Owns intent understanding, planning, permitted resource use, task execution, and result delivery.",handoff:"Receives authorized context and ready resources; sends blockers and outcomes to the responsible owner."}].map((item) => <div key={item.name} className="rounded-lg border border-border p-3"><p className="text-xs font-semibold text-foreground">{item.name}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{item.role}</p><p className="mt-3 border-t border-border pt-2 text-xs leading-5 text-foreground">{item.handoff}</p></div>)}
                  </div>
                  <div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Handoff contract</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Every handoff should carry: source workflow, target owner, reason, required action, relevant context / references, current status, and a return signal (done, cancelled, rejected, or blocked). The receiving owner acknowledges the handoff before the initiating workflow assumes it is resolved.</p></div>
                </div>}
                {activeImprovement === "io" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Workflow Input → Output Mapping</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">A first-pass contract based on the selected workflow's ownership and micro-flow. Exact field schemas remain to be verified against existing APIs and data.</p></div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-border p-3"><p className="text-xs font-semibold text-foreground">Inputs required</p><ol className="mt-3 space-y-2">{inputs.map((item,index)=><li key={item} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-emerald-700 dark:text-emerald-400">{String(index+1).padStart(2,"0")}</span>{item}</li>)}</ol></div>
                    <div className="rounded-lg border border-border p-3"><p className="text-xs font-semibold text-foreground">Outputs produced</p><ol className="mt-3 space-y-2">{outputs.map((item,index)=><li key={item} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-blue-700 dark:text-blue-400">{String(index+1).padStart(2,"0")}</span>{item}</li>)}</ol></div>
                  </div>
                  <div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Information flow</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Source context → input validation → workflow micro-flow → output generation → quality / permission checks → receiving workflow or user. Each output should identify its source, owner, and status.</p></div>
                </div>}
                {activeImprovement === "exceptions" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Decision & Exception Flows</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Defined fallback paths prevent silent failures, unauthorized actions, and false completion claims.</p></div>
                  <div className="space-y-3">{scenarios.map((item,index)=><article key={item.title} className="rounded-lg border border-border p-3"><div className="flex items-start gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{String(index+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><h4 className="text-xs font-semibold text-foreground">{item.title}</h4><p className="mt-2 text-xs leading-5 text-muted-foreground"><strong>Signal:</strong> {item.signal}</p><p className="mt-1 text-xs leading-5 text-muted-foreground"><strong>Action:</strong> {item.action}</p><p className="mt-1 text-xs leading-5 text-muted-foreground"><strong>Recovery:</strong> {item.recovery}</p></div></div></article>)}</div>
                </div>}
                {activeImprovement === "impact" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Cross-Workflow Relationship & Impact Explorer</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Shows which mapped workflows may need review when the selected workflow changes.</p></div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs font-semibold text-foreground">Change origin</p><p className="mt-1 text-sm text-foreground">{selectedWorkflow.name}</p><p className="mt-1 text-[11px] text-muted-foreground">Owner: {owner}</p></div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2"><div><p className="mb-2 text-xs font-semibold text-foreground">Potentially affected workflows</p>{related.length ? <ul className="space-y-2">{related.map((item) => <li key={item.id} className="rounded-md border border-border p-2.5"><p className="text-xs font-medium text-foreground">{item.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{item.groupTitle}</p></li>)}</ul> : <p className="text-xs text-muted-foreground">No mapped relationships found.</p>}</div><div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Impact review sequence</p><ol className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground"><li>1. Identify the changed input, output, permission, or resource.</li><li>2. Trace incoming and outgoing mapped relationships.</li><li>3. Check receiving workflow contracts and readiness.</li><li>4. Notify owners and revalidate affected handoffs.</li><li>5. Record unaffected areas and any unresolved impact.</li></ol></div></div>
                  <p className="text-[11px] leading-5 text-muted-foreground">This is a design-time impact trace based on currently mapped edges, not a live dependency scanner or proof of runtime coupling.</p>
                </div>}
                {activeImprovement === "validation" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Completion & Validation Criteria</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">A workflow is complete only when its outcome is supported by evidence, not merely because its steps were viewed or checked.</p></div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">{checks.map((item,index)=><div key={item} className="flex items-start gap-2 rounded-lg border border-border p-3"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{index+1}</span><p className="text-xs leading-5 text-foreground">{item}</p></div>)}</div>
                  <div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Completion states</p><div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"><div><p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Completed</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">All required criteria pass and evidence is available.</p></div><div><p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Partial / Blocked</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Some work is done, but a dependency or criterion remains unresolved.</p></div><div><p className="text-xs font-semibold text-red-700 dark:text-red-400">Failed</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">A required operation failed or a criterion cannot be met; reason and recovery path are recorded.</p></div></div></div>
                </div>}
              </div>
            );
          })()}
        </div>
        <p className="text-[11px] leading-5 text-muted-foreground">All six layers are planning/design views. They do not execute workflows, change project records, persist progress, or verify live API / database behavior. Dependency links and input/output contracts must be confirmed during implementation.</p>
      </section>}

      {viewMode === "list" && <p className="mt-4 text-xs leading-5 text-muted-foreground">Design-only architecture map. Workflow ownership, screen journeys, and handoffs are documented proposals; actual routes, APIs, database behavior, and live execution status must be verified separately before implementation.</p>}
    </AdminPageContainer>
  );
}
