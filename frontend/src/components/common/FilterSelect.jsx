export default function FilterSelect({
  label,
  value,
  onChange,
  options = [],
  disabled = false,
}) {
  const selectId = `admin-filter-${String(label || "select").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div className="w-full sm:min-w-40 sm:max-w-56">
      <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
      </label>
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
