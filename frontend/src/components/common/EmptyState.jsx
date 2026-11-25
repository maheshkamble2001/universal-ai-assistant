export default function EmptyState({
  title = "No records found",
  description = "There is no data to display yet.",
  action,
  icon = "○",
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
      <span aria-hidden="true" className="mb-3 text-3xl text-muted-foreground">{icon}</span>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
