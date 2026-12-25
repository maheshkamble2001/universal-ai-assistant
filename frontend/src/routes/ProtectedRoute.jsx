import { Navigate } from "react-router-dom";
import useAuthSession from "../features/auth/hooks/useAuthSession";
import { LoadingScreen } from "../components/common/AppFeedback";

/**
 * Verify the browser session against the legacy backend before rendering
 * protected routes. Backend authorization remains authoritative for APIs.
 */
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuthSession();

  if (loading) {
    return <LoadingScreen label="Verifying your session" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
