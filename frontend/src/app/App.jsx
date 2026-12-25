import { Suspense } from "react";
import AppRoutes from "../routes";
import RouteLoadingFallback from "../components/common/RouteLoadingFallback";
import { AppErrorBoundary, SplashScreen } from "../components/common/AppFeedback";
import "../App.css";

export default function App() {
  return (
    <AppErrorBoundary>
      <SplashScreen />
      <Suspense fallback={<RouteLoadingFallback />}>
        <AppRoutes />
      </Suspense>
    </AppErrorBoundary>
  );
}
