export default function ErrorState({
  message = "Something went wrong.",
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-5"
    >
      <p className="text-sm font-medium text-rose-600 dark:text-rose-300">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-500/15 dark:text-rose-300"
        >
          Try again
        </button>
      )}
    </div>
  );
}
