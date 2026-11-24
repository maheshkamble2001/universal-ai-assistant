
import { useCallback, useEffect, useState } from "react";
import { apiRequest, buildQueryString } from "../lib/apiClient";

export function useServerTable({
  endpoint,
  initialPageSize = 10,
  initialFilters = {},
  enabled = true,
}) {
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const [filters, setFilters] = useState(() => ({ ...initialFilters }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const setFilter = useCallback((name, value) => {
    setFilters((current) => {
      if (current[name] === value) return current;
      return { ...current, [name]: value };
    });

    setPage(1);
  }, []);

  const updateFilters = useCallback((nextFilters) => {
    setFilters((current) => {
      const next = { ...current, ...nextFilters };

      if (JSON.stringify(current) === JSON.stringify(next)) {
        return current;
      }

      return next;
    });

    setPage(1);
  }, []);

  const changePageSize = useCallback((size) => {
    const parsedSize = Number(size);

    if (!Number.isInteger(parsedSize) || parsedSize < 1) return;

    setPageSizeState(Math.min(parsedSize, 100));
    setPage(1);
  }, []);

  const refresh = useCallback(() => {
    setRefreshKey((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !endpoint) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadData() {
      setLoading(true);
      setError("");

      const query = buildQueryString({
        page,
        limit: pageSize,
        ...filters,
      });

      try {
        const result = await apiRequest(`${endpoint}${query}`, {
          signal: controller.signal,
        });

        if (!result?.success) {
          throw new Error(result?.message || "Unable to load records.");
        }

        if (!Array.isArray(result.data) || !result.pagination) {
          throw new Error(
            "Invalid API response. Expected data and pagination."
          );
        }

        setData(result.data);
        setPagination(result.pagination);
      } catch (err) {
        if (err.name === "AbortError") return;

        setData([]);
        setPagination(null);
        setError(err.message || "Something went wrong.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => controller.abort();
  }, [
    endpoint,
    page,
    pageSize,
    filters,
    enabled,
    refreshKey,
  ]);

  return {
    data,
    pagination,
    page,
    pageSize,
    filters,
    loading,
    error,
    setPage,
    setFilter,
    updateFilters,
    setPageSize: changePageSize,
    refresh,
  };
}
