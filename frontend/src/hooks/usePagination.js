import { useMemo, useState } from "react";

export default function usePagination(items = [], pageSize = 10) {
  const [page, setPage] = useState(1);
  const safePageSize = Math.max(1, Number(pageSize) || 10);
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(() => items.slice((currentPage - 1) * safePageSize, currentPage * safePageSize), [items, currentPage, safePageSize]);

  return {
    items: pageItems,
    page: currentPage,
    pageSize: safePageSize,
    totalItems: items.length,
    totalPages,
    hasPrevious: currentPage > 1,
    hasNext: currentPage < totalPages,
    goToPage: (nextPage) => setPage(Math.min(totalPages, Math.max(1, Number(nextPage) || 1))),
    nextPage: () => setPage((current) => Math.min(totalPages, current + 1)),
    previousPage: () => setPage((current) => Math.max(1, current - 1)),
    resetPage: () => setPage(1),
  };
}
