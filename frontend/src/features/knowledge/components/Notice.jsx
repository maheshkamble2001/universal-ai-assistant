export default function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div role="status" className={`rounded-lg border p-3 text-sm ${notice.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
      {notice.message}
    </div>
  );
}
