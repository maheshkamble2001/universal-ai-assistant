
export default function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  label = "Search",
  disabled = false,
}) {
  return (
    <div className="w-full sm:max-w-sm">
      <label className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
      </label>

      <div className="relative">
        <input
          type="search"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
        />
      </div>
    </div>
  );
}
