import LoadingProgress from "./LoadingProgress";

export default function RouteLoadingFallback() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-700"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <LoadingProgress label="Loading page" estimateSeconds={5} />
      </div>
    </main>
  );
}
