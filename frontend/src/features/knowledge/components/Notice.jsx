export default function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div role="status" className={`rounded-2xl border p-4 text-sm ${notice.type === "error" ? "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300" : "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"}`}>
      {notice.message}
    </div>
  );
}
