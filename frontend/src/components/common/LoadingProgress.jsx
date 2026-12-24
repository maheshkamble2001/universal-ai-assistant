import { useEffect, useState } from "react";

/**
 * Time-based estimate for requests that do not expose server-side progress events.
 * The percentage is explicitly an estimate, not a measurement of completed work.
 */
export default function LoadingProgress({
  label = "Loading",
  estimateSeconds = 10,
  tone = "light",
  compact = false,
  progress = null,
  stage = "",
  remainingSeconds: reportedRemainingSeconds = null,
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const estimate = Math.max(1, Number(estimateSeconds) || 10);
  const hasReportedProgress = Number.isFinite(progress);
  const percentage = hasReportedProgress
    ? Math.min(100, Math.max(0, Math.round(progress)))
    : Math.min(95, Math.round((elapsedSeconds / estimate) * 100));
  const remainingSeconds = Number.isFinite(reportedRemainingSeconds)
    ? Math.max(0, Math.ceil(reportedRemainingSeconds))
    : Math.max(0, estimate - elapsedSeconds);
  const isDark = tone === "dark";

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const muted = isDark ? "text-gray-400" : "text-muted-foreground";
  const track = isDark ? "bg-gray-700" : "bg-muted";
  const fill = isDark ? "bg-emerald-400" : "bg-emerald-600";

  return (
    <div className={`aether-loading-progress ${compact ? "is-compact w-full space-y-1.5" : "w-full max-w-md space-y-2"}`}>
      <div className="aether-loading-progress-heading flex items-center justify-between gap-3 text-xs">
        <span className={"aether-loading-progress-label " + (isDark ? "font-medium text-gray-200" : "font-medium text-foreground")}>{stage || label}</span>
        <span className={"aether-loading-progress-percent " + muted + " tabular-nums"}>{percentage}%</span>
      </div>
      <div
        className={"aether-loading-progress-track " + track + " h-1.5 w-full overflow-hidden rounded-full"}
        role="progressbar"
        aria-label={`${label} ${hasReportedProgress ? "server-reported" : "estimated"} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <div className={"aether-loading-progress-fill " + fill + " h-full rounded-full transition-[width] duration-700 ease-out"} style={{ width: `${percentage}%` }} />
      </div>
      <div className={"aether-loading-progress-meta flex items-center justify-between gap-2 text-[11px] " + muted}>
        <span>Elapsed: {elapsedSeconds}s</span>
        <span className="text-right">
          {hasReportedProgress
            ? Number.isFinite(reportedRemainingSeconds) ? `Approx. ${remainingSeconds}s remaining` : "Live progress from server"
            : elapsedSeconds >= estimate ? "Taking longer than usual…" : `Approx. ${remainingSeconds}s remaining`}
        </span>
      </div>
      <p className={"aether-loading-progress-note text-[10px] " + muted}>
        {hasReportedProgress ? "Progress reported by the server." : "Estimated by elapsed time; actual completion may vary."}
      </p>
    </div>
  );
}
