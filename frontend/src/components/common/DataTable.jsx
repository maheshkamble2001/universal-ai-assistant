import LoadingProgress from "./LoadingProgress";

export default function DataTable({
  columns = [],
  data = [],
  rowKey = "id",
  loading = false,
  error = "",
  emptyMessage = "No records found.",
}) {
  const rows = Array.isArray(data) ? data : [];
  const columnCount = Math.max(columns.length, 1);

  return (
    <div className="admin-data-table w-full overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
      <table
        className="w-full min-w-max text-left text-sm"
        aria-busy={loading}
      >
        <thead className="border-b border-border bg-muted/60 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="whitespace-nowrap px-4 py-3.5 font-semibold sm:px-5"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-border/80">
          {loading ? (
            <tr>
              <td
                colSpan={columnCount}
                role="status"
                className="px-5 py-12 text-center text-sm text-muted-foreground"
              >
                <div className="mx-auto max-w-sm"><LoadingProgress label="Loading records" estimateSeconds={7} /></div>
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td
                colSpan={columnCount}
                role="alert"
                className="px-5 py-12 text-center text-sm text-rose-500"
              >
                {error}
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={columnCount}
                className="px-5 py-12 text-center text-sm text-muted-foreground"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr
                key={row?.[rowKey] ?? index}
                className="transition-colors hover:bg-muted/40"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="whitespace-nowrap px-4 py-3.5 text-foreground sm:px-5"
                  >
                    {typeof column.render === "function"
                      ? column.render(row)
                      : (row?.[column.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
