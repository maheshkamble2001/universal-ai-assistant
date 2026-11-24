import { Navigate } from "react-router-dom";

export default function MasterAdminRoute({ children }) {
  const userRaw = sessionStorage.getItem("user");
  let user = null;

  try {
    user = userRaw ? JSON.parse(userRaw) : null;
  } catch {
    user = null;
  }

  if (!user?.isMasterAdmin) {
    return <Navigate to="/chat" replace />;
  }

  return children;
}
