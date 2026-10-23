
export default function TablePagination({
  pagination,
  page,
  onPageChange,
  pageSize,
  onPageSizeChange,
  disabled = false,
}) {
  if (!pagination) return null;

  const {
    totalRecords = 0,
    totalPages = 0,
    hasPreviousPage = page > 1,
    hasNextPage = page < totalPages,
  } = pagination;

  return (
    <div className="flex flex-col gap-4 border-t border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
        <span>
          Page {page} of {totalPages}
        </span>

        <span>({totalRecords} records)</span>

        {onPageSizeChange && (
          <select
            aria-label="Records per page"
            value={pageSize}
            disabled={disabled}
            onChange={(event) =>
              onPageSizeChange(Number(event.target.value))
            }
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5"
          >
            {[5, 10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled || !hasPreviousPage}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>

        <button
          type="button"
          disabled={disabled || !hasNextPage}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
