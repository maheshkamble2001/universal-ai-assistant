
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiRequest } from "../../api/adminApi";
import AdminPageContainer from "../../components/common/AdminPageContainer";
import PageHeader from "../../components/common/PageHeader";
import LoadingState from "../../components/common/LoadingState";
import ErrorState from "../../components/common/ErrorState";

const moduleConfig = {
  "/admin/ai-providers": {
    title: "AI Provider Management",
    description: "Configure AI providers and models.",
    endpoint: "/admin/ai-providers",
  },
  "/admin/features": {
    title: "Feature Management",
    description: "Manage available AI features.",
    endpoint: "/admin/features",
  },
  "/admin/requests": {
    title: "Requests",
    description: "Review feature and access requests.",
    endpoint: "/admin/requests",
  },
  "/admin/audit-logs": {
    title: "Audit Logs",
    description: "Review system audit activity.",
    endpoint: "/admin/audit-logs",
  },
};

export default function AdminModulePage() {
  const location = useLocation();
  const config = moduleConfig[location.pathname];

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((current) => current + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadModule() {
      if (!config?.endpoint) {
        setError("This admin module does not exist.");
        setMessage("");
        return;
      }

      setLoading(true);
      setError("");
      setMessage("");

      try {
        const result = await apiRequest(config.endpoint);

        if (cancelled) return;

        if (!result?.success) {
          throw new Error(
            result?.message || "Unable to load this module."
          );
        }

        setMessage(
          result.message || "Module access verified successfully."
        );
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Unable to load this module."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadModule();

    return () => {
      cancelled = true;
    };
  }, [config?.endpoint, refreshKey]);

  if (!config) {
    return (
      <AdminPageContainer>
        <ErrorState
          message="Admin module not found. Please check the route."
        />
      </AdminPageContainer>
    );
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Refresh
          </button>
        }
      />

      {loading && <LoadingState message="Checking module access..." />}

      {!loading && error && (
        <ErrorState message={error} onRetry={refresh} />
      )}

      {!loading && !error && message && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="font-semibold text-blue-900">
            Module Access
          </h2>

          <p className="mt-2 text-sm text-blue-800">
            {message}
          </p>

          <p className="mt-3 text-sm text-blue-700">
            The module access check is complete. The management
            interface and CRUD operations can be implemented next.
          </p>
        </section>
      )}
    </AdminPageContainer>
  );
}
