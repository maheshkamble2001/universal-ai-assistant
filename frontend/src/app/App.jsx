import { Suspense } from "react";
import AppRoutes from "../routes";
import RouteLoadingFallback from "../components/common/RouteLoadingFallback";
import "../App.css";

export default function App() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <AppRoutes />
    </Suspense>
  );
}
