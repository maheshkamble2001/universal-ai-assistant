import { Navigate } from "react-router-dom";
import useAuthSession from "../features/auth/hooks/useAuthSession";

/**
 * Verify the browser session against the legacy backend before rendering
 * protected routes. Backend authorization remains authoritative for APIs.
 */
export default function ProtectedRoute({ children }) {
  const token = sessionStorage.getItem("accessToken");
  const { user, loading } = useAuthSession();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" aria-hidden="true" />
          <span className="text-sm text-muted-foreground">Verifying your session…</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
