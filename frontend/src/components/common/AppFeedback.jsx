import { Component, useEffect, useState } from "react";
import { Link } from "react-router-dom";

function AetherMark({ small = false }) {
  return (
    <div className={`aether-feedback-mark ${small ? "aether-feedback-mark-small" : ""}`} aria-hidden="true">
      <span>A</span>
      <i />
    </div>
  );
}

export function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 900);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <main className="aether-splash-screen" role="status" aria-live="polite" aria-label="Starting Aether">
      <div className="aether-splash-content">
        <AetherMark />
        <p className="aether-splash-kicker">INTELLIGENCE THAT GROWS WITH YOU</p>
        <h1>Aether</h1>
        <p className="aether-splash-mission">मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास.</p>
        <div className="aether-splash-progress" aria-hidden="true"><span /></div>
        <span className="aether-splash-caption">Preparing your workspace</span>
      </div>
      <span className="aether-splash-version">AETHER · PERSONAL INTELLIGENCE</span>
    </main>
  );
}

export function LoadingScreen({ label = "Preparing your workspace", compact = false }) {
  return (
    <main className={`aether-loading-screen ${compact ? "aether-loading-compact" : ""}`} role="status" aria-live="polite">
      <div className="aether-loading-card">
        <AetherMark small />
        <div className="aether-loading-copy">
          <strong>{label}</strong>
          <span>Please wait while Aether gets things ready.</span>
        </div>
        <span className="aether-loading-spinner" aria-hidden="true" />
      </div>
    </main>
  );
}

export function ErrorScreen({ onRetry, title = "Something went wrong", message = "Aether could not complete this action. Please try again." }) {
  return (
    <main className="aether-error-screen" role="alert">
      <section className="aether-error-card">
        <div className="aether-error-symbol" aria-hidden="true">!</div>
        <p className="aether-error-eyebrow">AETHER · SYSTEM NOTICE</p>
        <h1>{title}</h1>
        <p className="aether-error-message">{message}</p>
        <div className="aether-error-actions">
          <button type="button" className="aether-error-primary" onClick={onRetry || (() => window.location.reload())}>
            Try again
          </button>
          <button type="button" className="aether-error-secondary" onClick={() => { window.location.href = "/login"; }}>
            Return to sign in
          </button>
        </div>
        <p className="aether-error-help">Your work may not have been saved. If this keeps happening, contact your administrator.</p>
      </section>
    </main>
  );
}


export function NotFoundScreen() {
  return (
    <main className="aether-error-screen" role="main">
      <section className="aether-error-card">
        <div className="aether-error-symbol" aria-hidden="true">404</div>
        <p className="aether-error-eyebrow">AETHER · PAGE NOT FOUND</p>
        <h1>This page doesn’t exist</h1>
        <p className="aether-error-message">The link may be incorrect, or the page may have moved. Check the address and try again.</p>
        <div className="aether-error-actions">
          <Link className="aether-error-primary" to="/login">Go to sign in</Link>
          <button type="button" className="aether-error-secondary" onClick={() => window.history.back()}>Go back</button>
        </div>
      </section>
    </main>
  );
}



function getApiErrorPresentation(error) {
  const status = Number(error?.status || error?.response?.status);
  const code = String(error?.code || "");
  const isTimeout = code === "ETIMEDOUT" || code === "ECONNABORTED" ||
    error?.name === "TimeoutError" || error?.name === "AbortError";

  if (isTimeout) {
    return {
      eyebrow: "AETHER · REQUEST TIMEOUT",
      title: "The request took too long",
      message: "The server did not respond in time. Check your connection and try again.",
    };
  }
  if (status === 503 || status === 502 || status === 504) {
    return {
      eyebrow: "AETHER · SERVICE UNAVAILABLE",
      title: "Aether is temporarily unavailable",
      message: "The service may be restarting or under heavy load. Please wait a moment and try again.",
    };
  }
  if (status >= 500) {
    return {
      eyebrow: "AETHER · SERVER ERROR",
      title: "The server couldn’t complete this request",
      message: "Something went wrong on the server. Your current screen is safe; try the request again shortly.",
    };
  }
  return {
    eyebrow: "AETHER · REQUEST ERROR",
    title: "We couldn’t complete that request",
    message: "Please try again. If the problem continues, contact your administrator.",
  };
}


export function ApiErrorNotice({ error, onDismiss }) {
  const presentation = getApiErrorPresentation(error);
  const status = Number(error?.status || error?.response?.status);

  return (
    <div role="alert" className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-red-800/70 bg-red-950/40 px-4 py-3 text-sm text-red-200">
      <div className="min-w-0">
        <p className="font-semibold">{presentation.title}</p>
        <p className="mt-1 text-xs leading-5 text-red-200/80">{presentation.message}</p>
        {Number.isFinite(status) && status > 0 && <p className="mt-1 text-[10px] text-red-200/60">HTTP {status}</p>}
      </div>
      {onDismiss && <button type="button" onClick={onDismiss} aria-label="Dismiss error" className="shrink-0 rounded px-2 text-lg leading-5 text-red-200 hover:bg-red-900/50">×</button>}
    </div>
  );
}

export function ApiErrorScreen({ error, onRetry, onDismiss }) {
  const presentation = getApiErrorPresentation(error);
  const status = Number(error?.status || error?.response?.status);

  return (
    <main className="aether-error-screen" role="alert">
      <section className="aether-error-card">
        <div className="aether-error-symbol" aria-hidden="true">
          {Number.isFinite(status) && status >= 500 ? "5xx" : "!"}
        </div>
        <p className="aether-error-eyebrow">{presentation.eyebrow}</p>
        <h1>{presentation.title}</h1>
        <p className="aether-error-message">{presentation.message}</p>
        <div className="aether-error-actions">
          {onRetry && (
            <button type="button" className="aether-error-primary" onClick={onRetry}>
              Try again
            </button>
          )}
          {onDismiss && (
            <button type="button" className="aether-error-secondary" onClick={onDismiss}>
              Go back
            </button>
          )}
        </div>
        {Number.isFinite(status) && status > 0 && (
          <p className="aether-error-help">Error reference: HTTP {status}</p>
        )}
      </section>
    </main>
  );
}

export function NetworkErrorScreen({ onRetry }) {
  return (
    <main className="aether-error-screen" role="alert">
      <section className="aether-error-card">
        <div className="aether-error-symbol" aria-hidden="true">!</div>
        <p className="aether-error-eyebrow">AETHER · CONNECTION NOTICE</p>
        <h1>You’re offline</h1>
        <p className="aether-error-message">Aether can’t reach online services because this device has no internet connection. Check your connection and try again.</p>
        <div className="aether-error-actions">
          <button type="button" className="aether-error-primary" onClick={onRetry}>Try again</button>
        </div>
        <p className="aether-error-help">Your existing local data has not been intentionally changed by this screen.</p>
      </section>
    </main>
  );
}

export function NetworkStatusGuard({ children }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleRetry = () => {
    const online = typeof navigator === "undefined" ? true : navigator.onLine;
    setIsOnline(online);
    if (online) window.location.reload();
  };

  if (!isOnline) return <NetworkErrorScreen onRetry={handleRetry} />;
  return children;
}

export class AppErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Keep diagnostics in the browser console; never expose stack traces to users.
    console.error("Aether application error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorScreen />;
    }
    return this.props.children;
  }
}
