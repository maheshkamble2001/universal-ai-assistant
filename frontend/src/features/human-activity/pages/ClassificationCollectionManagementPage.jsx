import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const MANAGEMENTS = {
  role: { title: "Role Management", group: "Human Identity", collection: "Role", description: "Manage the catalogue of roles people perform within professions, teams and organisations." },
  designation: { title: "Designation Management", group: "Human Identity", collection: "Designation", description: "Manage professional designations and position titles." },
  skill: { title: "Skill Management", group: "Human Identity", collection: "Skill", description: "Manage skills and capabilities that describe what a person can do." },
  expertise: { title: "Expertise Management", group: "Human Identity", collection: "Expertise", description: "Manage areas and levels of specialist expertise." },
  category: { title: "Category Management", group: "Work", collection: "Category", description: "Manage work categories used to organise activities and responsibilities." },
  responsibility: { title: "Responsibility Management", group: "Work", collection: "Responsibility", description: "Manage responsibilities associated with work, roles and teams." },
  department: { title: "Department Management", group: "Work", collection: "Department", description: "Manage organisational departments and functional units." },
  business: { title: "Business Management", group: "Work", collection: "Business", description: "Manage business types and business entities in the work classification." },
  industry: { title: "Industry Management", group: "Work", collection: "Industry", description: "Manage industries and sectors in which work is performed." },
  requirement: { title: "Requirement Management", group: "Purpose & Requirement", collection: "Requirement", description: "Manage needs, constraints and requirements that drive work." },
  goal: { title: "Goal Management", group: "Purpose & Requirement", collection: "Goal", description: "Manage desired outcomes and measurable goals." },
  objective: { title: "Objective Management", group: "Purpose & Requirement", collection: "Objective", description: "Manage specific objectives that contribute to goals." },
  project: { title: "Project Management", group: "Purpose & Requirement", collection: "Project", description: "Manage projects that organise work toward defined outcomes." },
  client: { title: "Client Management", group: "Purpose & Requirement", collection: "Client", description: "Manage clients and stakeholders associated with work." },
  process: { title: "Process Management", group: "Execution", collection: "Process", description: "Manage repeatable processes used to complete work." },
  workflow: { title: "Workflow Management", group: "Execution", collection: "Workflow", description: "Manage workflows and their connected execution steps." },
  location: { title: "Location Management", group: "Execution", collection: "Location", description: "Manage physical and virtual locations where work happens." },
  resource: { title: "Resource Management", group: "Execution", collection: "Resource", description: "Manage resources required to perform work." },
  tool: { title: "Tool Management", group: "Execution", collection: "Tool", description: "Manage tools and applications used during execution." },
};

export default function ClassificationCollectionManagementPage({ managementKey }) {
  const config = MANAGEMENTS[managementKey];
  if (!config) return <AdminPageContainer><PageHeader title="Management" description="The requested management page is not configured." /></AdminPageContainer>;

  return (
    <AdminPageContainer>
      <PageHeader title={config.title} description={config.description} />
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{config.group} Classification</p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">{config.collection} Collection</h2>
            <p className="mt-1 text-sm text-muted-foreground">Dedicated workspace for the {config.collection.toLowerCase()} management.</p>
          </div>
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">Page ready · Functionality next</span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Classification Group</p><p className="mt-1 font-medium">{config.group}</p></div>
          <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Management Collection</p><p className="mt-1 font-medium">{config.collection}</p></div>
          <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Workspace</p><p className="mt-1 font-medium">Dedicated page</p></div>
        </div>
      </section>
      <section className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
        <h2 className="font-semibold text-foreground">{config.collection} Directory</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">The dedicated page and navigation are in place. Create, edit, search, lifecycle controls and AI generation will be connected in the next implementation phase.</p>
      </section>
    </AdminPageContainer>
  );
}
