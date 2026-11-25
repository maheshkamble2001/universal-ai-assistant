const statusStyles = {
  active: "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  inactive: "border-border bg-muted text-muted-foreground",
  pending: "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  approved: "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  rejected: "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300",
  paid: "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  disabled: "border-border bg-muted text-muted-foreground",
};

export default function StatusBadge({ status, label }) {
  const normalizedStatus = String(status ?? "")
    .toLowerCase()
    .replace(/\s+/g, "_");

  const className =
    statusStyles[normalizedStatus] ||
    "border-border bg-muted text-muted-foreground";

  const displayLabel =
    label ?? (status ? String(status).replace(/_/g, " ") : "Unknown");

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${className}`}>
      {displayLabel}
    </span>
  );
}
