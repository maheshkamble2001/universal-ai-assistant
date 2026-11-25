export default function EmptyState({
  title = "No data found",
  description,
  action,
  icon = "○",
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
      <span aria-hidden="true" className="text-3xl text-muted-foreground">{icon}</span>
      <h3 className="font-semibold text-foreground">{title}</h3>
      {description && <p className="max-w-md text-sm leading-6 text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
