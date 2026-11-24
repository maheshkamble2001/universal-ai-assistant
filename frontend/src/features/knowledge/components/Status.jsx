const styles = {
  PUBLISHED: "bg-emerald-50 text-emerald-700",
  APPROVED: "bg-blue-50 text-blue-700",
  PENDING_REVIEW: "bg-amber-50 text-amber-700",
  REJECTED: "bg-red-50 text-red-700",
  ARCHIVED: "bg-slate-100 text-slate-600",
};

export default function Status({ value }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[value] || "bg-slate-100 text-slate-600"}`}>
      {value?.replaceAll("_", " ")}
    </span>
  );
}
