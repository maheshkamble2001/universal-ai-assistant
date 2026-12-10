export default function PageSection({ id, title, description, actions, children, className = "" }) {
  return (
    <section id={id} className={`admin-page-section scroll-mt-24 min-w-0 overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm shadow-slate-950/[0.04] backdrop-blur ${className}`}>
      {(title || description || actions) && (
        <header className="flex flex-col gap-3 border-b border-border/80 bg-background/35 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>}
            {description && <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="min-w-0 p-5 sm:p-6">{children}</div>
    </section>
  );
}