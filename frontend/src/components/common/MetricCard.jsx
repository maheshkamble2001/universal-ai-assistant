export default function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
}) {
  const tones = {
    neutral: "border-border bg-muted text-muted-foreground",
    info: "border-sky-400/20 bg-sky-400/10 text-sky-500",
    success: "border-emerald-400/20 bg-emerald-400/10 text-emerald-500",
    warning: "border-amber-400/20 bg-amber-400/10 text-amber-500",
    danger: "border-rose-400/20 bg-rose-400/10 text-rose-500",
  };

  return (
    <article className="admin-metric-card min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {icon && (
          <span
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm ${tones[tone] || tones.neutral}`}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 break-words text-2xl font-semibold tabular-nums tracking-tight text-foreground sm:text-3xl">
        {value ?? "—"}
      </p>
      {hint && (
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{hint}</p>
      )}
    </article>
  );
}
