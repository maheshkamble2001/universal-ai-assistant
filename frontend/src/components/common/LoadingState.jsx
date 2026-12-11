import LoadingProgress from "./LoadingProgress";

export default function LoadingState({
  message = "Loading...",
  estimateSeconds = 8,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-32 items-center justify-center rounded-2xl border border-border bg-card px-5 py-8"
    >
      <div className="w-full max-w-md">
        <LoadingProgress label={message} estimateSeconds={estimateSeconds} />
      </div>
    </div>
  );
}
