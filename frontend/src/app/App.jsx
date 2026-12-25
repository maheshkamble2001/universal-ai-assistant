import { Suspense } from "react";
import AppRoutes from "../routes";
import RouteLoadingFallback from "../components/common/RouteLoadingFallback";
import { AppErrorBoundary, NetworkStatusGuard, SplashScreen } from "../components/common/AppFeedback";
import "../App.css";

export default function App() {
  return (
    <AppErrorBoundary>
      <SplashScreen />
      <NetworkStatusGuard>
        <Suspense fallback={<RouteLoadingFallback />}>
          <AppRoutes />
        </Suspense>
      </NetworkStatusGuard>
    </AppErrorBoundary>
  );
}
