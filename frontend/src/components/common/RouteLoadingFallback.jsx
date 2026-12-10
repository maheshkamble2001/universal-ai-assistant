export default function RouteLoadingFallback() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-700"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"
          aria-hidden="true"
        />
        <span className="text-sm font-medium">Loading page...</span>
      </div>
    </main>
  );
}
