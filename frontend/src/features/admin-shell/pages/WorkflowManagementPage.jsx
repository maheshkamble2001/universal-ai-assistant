import { useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const PERSPECTIVES = [
  {
    id: "complete",
    title: "Complete View",
    subtitle: "See the overall project from every perspective.",
    description:
      "A unified perspective that brings together administration, development, and Aether AI.",
    marker: "01",
  },
  {
    id: "admin",
    title: "Master Admin",
    subtitle: "Project ownership, governance, and management.",
    description:
      "Focus on the work and decisions managed by the Master Admin.",
    marker: "02",
  },
  {
    id: "developer",
    title: "Developer",
    subtitle: "Architecture, development, and implementation.",
    description:
      "Focus on the work required to design, build, integrate, and maintain the project.",
    marker: "03",
  },
  {
    id: "aether",
    title: "Aether AI",
    subtitle: "AI understanding, planning, and execution.",
    description:
      "Focus on how Aether understands the project, uses its available context, plans, and performs tasks.",
    marker: "04",
  },
];

export default function WorkflowManagementPage() {
  const [selectedPerspective, setSelectedPerspective] = useState("complete");
  const activePerspective =
    PERSPECTIVES.find((item) => item.id === selectedPerspective) ??
    PERSPECTIVES[0];

  return (
    <AdminPageContainer>
      <PageHeader
        title="Project Mapping & Relationships"
        description="Choose a perspective to define how this project should be viewed."
      />

      <section className="mt-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Select Perspective
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Switch between the overall view and each project's key role.
            </p>
          </div>
          <span className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            {PERSPECTIVES.length} perspectives
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PERSPECTIVES.map((perspective) => {
            const isSelected = selectedPerspective === perspective.id;

            return (
              <button
                key={perspective.id}
                type="button"
                onClick={() => setSelectedPerspective(perspective.id)}
                aria-pressed={isSelected}
                className={[
                  "group rounded-xl border p-4 text-left transition-all",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2",
                  isSelected
                    ? "border-emerald-600 bg-emerald-50/70 shadow-sm dark:bg-emerald-950/25"
                    : "border-border bg-card hover:border-emerald-500/60 hover:bg-muted/40",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={[
                      "text-xs font-semibold tracking-wider",
                      isSelected
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-muted-foreground",
                    ].join(" ")}
                  >
                    {perspective.marker}
                  </span>
                  <span
                    className={[
                      "flex h-5 w-5 items-center justify-center rounded-full border text-xs",
                      isSelected
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-border text-transparent",
                    ].join(" ")}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-foreground">
                  {perspective.title}
                </h3>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {perspective.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active perspective
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {activePerspective.title}
            </span>
          </div>
          <p className="mt-3 text-sm leading-6 text-foreground">
            {activePerspective.description}
          </p>
        </div>
      </section>
    </AdminPageContainer>
  );
}
