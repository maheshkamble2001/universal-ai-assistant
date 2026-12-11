import { useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import LoadingProgress from "../../../components/common/LoadingProgress";

export default function AIProgressIndicator({ progressId, active, label = "AI is working" }) {
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!active || !progressId) {
      setProgress(null);
      return undefined;
    }
    let stopped = false;
    let inFlight = false;
    const poll = async () => {
      if (inFlight || stopped) return;
      inFlight = true;
      try {
        const response = await apiRequest(`/ai/progress/${encodeURIComponent(progressId)}`);
        if (!stopped && response?.success === true && response.data) setProgress(response.data);
      } catch {
        // Progress is best-effort; the generation request remains authoritative.
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const timer = window.setInterval(poll, 900);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [active, progressId]);

  if (!active) return null;
  return <div className="rounded-lg border border-border bg-background p-4">
    <LoadingProgress
      label={label}
      estimateSeconds={30}
      progress={progress?.progress ?? null}
      stage={progress?.stage ?? ""}
      remainingSeconds={progress?.remainingSeconds ?? null}
    />
  </div>;
}
