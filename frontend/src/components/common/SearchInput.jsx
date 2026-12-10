import { useId } from "react";

export default function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  label = "Search",
  disabled = false,
}) {
  const inputId = useId();

  return (
    <div className="w-full sm:max-w-sm">
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={inputId}
        type="search"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}
