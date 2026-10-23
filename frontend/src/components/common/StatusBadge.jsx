
const statusStyles = {
  active: "bg-green-100 text-green-700",
  inactive: "bg-gray-100 text-gray-600",
  pending: "bg-yellow-100 text-yellow-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  paid: "bg-blue-100 text-blue-700",
  disabled: "bg-gray-100 text-gray-600",
};

export default function StatusBadge({
  status,
  label,
}) {
  const normalizedStatus = String(status ?? "")
    .toLowerCase()
    .replace(/\s+/g, "_");

  const className =
    statusStyles[normalizedStatus] || "bg-gray-100 text-gray-700";

  const displayLabel =
    label ?? (status ? String(status).replace(/_/g, " ") : "Unknown");

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${className}`}
    >
      {displayLabel}
    </span>
  );
}
