export default function PageHeader({ title, description, actions }) {
  return (
    <header className="admin-page-header relative mb-6 overflow-hidden rounded-3xl border border-violet-400/20 bg-[radial-gradient(ellipse_at_90%_0%,rgba(34,211,238,0.13),transparent_38%),linear-gradient(120deg,rgba(30,27,75,0.96),rgba(15,23,42,0.98))] px-5 py-6 text-white shadow-xl shadow-slate-950/10 sm:px-7 sm:py-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full border border-cyan-200/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-2 top-0 h-32 w-32 rounded-full border border-violet-200/10" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-200/[0.08] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-100">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_9px_rgba(103,232,249,0.9)]" />
            Universal AI · Administration
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{description}</p>}
        </div>
        {actions && <div className="relative flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}