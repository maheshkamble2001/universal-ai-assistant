export default function LoadingState({
  message = "Loading...",
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-32 items-center justify-center gap-3 rounded-2xl border border-border bg-card px-5 py-8 text-sm text-muted-foreground"
    >
      <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
      {message}
    </div>
  );
}
