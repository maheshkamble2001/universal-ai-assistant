import { Navigate } from "react-router-dom";

/**
 * Client-side session presence check only.
 * Backend authorization remains the source of truth for protected API access.
 */
export default function ProtectedRoute({ children }) {
  const token = sessionStorage.getItem("accessToken");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
