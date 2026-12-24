import { useState } from "react";
import { useNavigate } from "react-router-dom";
import useAccountLogin from "../hooks/useMasterAdminLogin";
import useTheme from "../../../hooks/useTheme";

export default function Login() {
  const navigate = useNavigate();
  const { settings } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState(null);
  const { login, loading, error } = useAccountLogin();

  async function handleSubmit(event) {
    event.preventDefault();
    const authenticated = await login(email, password);
    if (authenticated) {
      let user = null;
      try {
        user = JSON.parse(sessionStorage.getItem("user") || "null");
      } catch {
        user = null;
      }
      const isMasterAdmin =
        user?.isMasterAdmin === true ||
        user?.isMasterAdmin === 1 ||
        user?.isMasterAdmin === "1";
      navigate(isMasterAdmin && Number(user?.roleId) === 1 ? "/admin" : "/chat", {
        replace: true,
      });
    }
  }

  return (
    <main
      className="login-page relative h-dvh min-h-0 overflow-hidden bg-background"
      data-design-template={settings.designTemplate}
      style={{
        "--login-primary": settings.primary,
        "--login-accent": settings.accent,
        "--login-background": settings.background,
        "--login-card": settings.card || "var(--card)",
        "--login-border": settings.border || "var(--border)",
      }}
    >
      <style>{`
        @keyframes loginCardIn {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes loginFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes blobFloat1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33%      { transform: translate(30px, -40px) scale(1.08); }
          66%      { transform: translate(-20px, 20px) scale(0.95); }
        }
        @keyframes blobFloat2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50%      { transform: translate(-40px, 30px) scale(1.1); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .login-card-enter { animation: loginCardIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .login-panel-enter { animation: loginFadeIn 0.7s 0.08s ease-out both; }
        .login-orbit { animation: loginOrbit 24s linear infinite; transform-origin: center; }
        .login-orbit-reverse { animation: loginOrbit 32s linear infinite reverse; transform-origin: center; }
        @keyframes loginOrbit { to { transform: rotate(360deg); } }
        .login-page { height: 100dvh; min-height: 0; overflow: hidden; }
        .login-page > .relative.z-10 { height: 100%; min-height: 0; }
        .login-page .login-card { max-height: 100%; }
        @media (max-height: 720px) {
          .login-page .login-card { padding: 0.75rem; }
          .login-page .login-brand { width: 2.5rem; height: 2.5rem; border-radius: 0.75rem; }
          .login-page .login-card .login-fade-enter.my-3 { margin-top: 0.5rem; margin-bottom: 0.5rem; }
          .login-page .login-card .login-fade-enter.mt-4 { margin-top: 0.5rem; }
          .login-page .login-card .primary-button { margin-top: 0.65rem; padding-top: 0.55rem; padding-bottom: 0.55rem; }
          .login-page .login-card .login-fade-enter.mt-4 > .mb-2\\.5 { margin-bottom: 0.35rem; }
          .login-page .login-card .login-fade-enter.mt-4 .mt-1\\.5 { margin-top: 0.25rem; }
          .login-page .login-card .login-fade-enter.mt-4 button { min-height: 1.8rem; padding-top: 0.2rem; padding-bottom: 0.2rem; }
          .login-page .login-card > .mt-3 { margin-top: 0.5rem; }
        }
        @media (max-height: 620px) {
          .login-page .login-card { padding: 0.5rem; }
          .login-page .login-brand { display: none; }
          .login-page .login-card .login-fade-enter.my-3 { margin-top: 0.35rem; margin-bottom: 0.35rem; }
          .login-page .login-card .login-fade-enter.mt-4 { margin-top: 0.35rem; }
          .login-page .login-card .primary-button { margin-top: 0.45rem; }
        }
        @media (prefers-reduced-motion: reduce) {
          .login-card-enter, .login-fade-enter, .login-panel-enter,
          .login-blob-1, .login-blob-2, .login-shimmer-text,
          .login-orbit, .login-orbit-reverse { animation: none !important; }
        }
        .login-fade-enter { animation: loginFadeIn 0.5s 0.15s ease-out both; }
        .login-blob-1     { animation: blobFloat1 14s ease-in-out infinite; }
        .login-blob-2     { animation: blobFloat2 18s ease-in-out infinite; }
        .login-shimmer-text {
          background: linear-gradient(
            90deg,
            hsl(var(--foreground)) 0%,
            hsl(var(--accent)) 50%,
            hsl(var(--foreground)) 100%
          );
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 5s linear infinite;
        }
      `}</style>

      {/* === Decorative background === */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {/* soft grid */}
        <div
          className="absolute inset-0 opacity-[0.35] dark:opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(hsl(var(--border)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--border)) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage:
              "radial-gradient(ellipse 60% 50% at 50% 50%, black 40%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 60% 50% at 50% 50%, black 40%, transparent 100%)",
          }}
        />
        {/* animated blobs */}
        <div className="login-blob-1 absolute -left-32 -top-32 h-96 w-96 rounded-full bg-accent/20 blur-[100px] dark:bg-accent/15" />
        <div className="login-blob-2 absolute -bottom-32 -right-32 h-[420px] w-[420px] rounded-full bg-accent/15 blur-[120px] dark:bg-accent/10" />
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,hsl(var(--accent)/0.08),transparent_70%)]" />
      </div>

      {/* === Premium split-screen authentication layout === */}
      <div className="relative z-10 mx-auto grid h-full min-h-0 w-full max-w-[1440px] grid-cols-1 lg:grid-cols-[0.92fr_1.08fr]">
        <section className="login-panel-enter relative hidden h-full min-h-0 overflow-hidden border-r border-emerald-900/10 bg-[#082b1d] px-8 py-8 text-white lg:flex lg:flex-col xl:px-12">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-emerald-400/15 blur-[100px]" />
            <div className="absolute -bottom-48 -right-36 h-[560px] w-[560px] rounded-full bg-lime-300/10 blur-[110px]" />
            <div className="absolute inset-0 opacity-[0.09]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.35) 1px, transparent 1px)", backgroundSize: "56px 56px", maskImage: "linear-gradient(to bottom, black, transparent 85%)" }} />
            <div className="login-orbit absolute left-1/2 top-[44%] h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-100/15" />
            <div className="login-orbit-reverse absolute left-1/2 top-[44%] h-[350px] w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-emerald-100/20" />
            <div className="absolute left-1/2 top-[44%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300/10 blur-3xl" />
          </div>

          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white p-2 shadow-xl shadow-black/20">
              <img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight">Aether</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-100/60">AI assistant</p>
            </div>
          </div>

          <div className="relative my-auto max-w-xl py-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-100/20 bg-white/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100/80">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,.9)]" />
              One account · Many possibilities
            </span>
            <h2 className="mt-5 text-3xl font-semibold leading-[1.12] tracking-tight xl:text-4xl">
              Your space to <span className="text-emerald-300">think, create</span> and evolve.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-emerald-50/65">
              Bring your ideas, knowledge and work together in one intelligent workspace.
            </p>
            <div className="mt-6 flex items-start gap-3 border-l-2 border-emerald-300/60 pl-4">
              <span className="text-2xl leading-none text-emerald-300">“</span>
              <p className="max-w-sm text-sm leading-6 text-emerald-50/85">
                मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास.
              </p>
            </div>
          </div>

          <div className="relative flex items-center justify-between gap-4 text-[10px] font-medium text-emerald-100/45">
            <span>Built for human potential</span>
            <span>Secure access to Aether</span>
          </div>
        </section>

        <section className="relative flex h-full min-h-0 items-center justify-center overflow-hidden px-3 py-3 sm:px-5 lg:px-7 xl:px-10">
          <div className="login-card-enter relative w-full max-w-[440px]">
            <div aria-hidden="true" className="absolute -inset-3 rounded-[32px] bg-gradient-to-br from-emerald-500/10 via-transparent to-lime-400/10 blur-2xl" />
        <form
          className="login-card relative w-full rounded-[22px] border border-border/60 bg-card/95 p-4 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.22)] backdrop-blur-2xl sm:p-5 dark:shadow-[0_24px_80px_-24px_rgba(0,0,0,0.65)]"
          onSubmit={handleSubmit}
          noValidate
        >
          {/* === Brand === */}
          <div className="login-fade-enter flex flex-col items-center text-center">
            <div className="login-brand group relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-[16px] bg-white p-2 shadow-lg shadow-emerald-900/20 ring-1 ring-emerald-700/15 transition-transform duration-300 hover:scale-105 dark:bg-emerald-950">\n              <img src="/aether-mark.svg" alt="Aether logo" className="h-full w-full object-contain" />\n            </div>\n\n            <p className="mt-3 text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground/70">
              Aether AI Assistant
            </p>

            <h1 className="login-shimmer-text mt-1 text-2xl font-bold leading-tight tracking-tight">
              Sign in to Aether
            </h1>

            <p className="page-description mt-1 max-w-[300px] text-xs leading-relaxed text-muted-foreground">
              Access your Aether account to continue.
            </p>
          </div>

          {/* === Divider === */}
          <div className="login-fade-enter my-3 flex items-center gap-3">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground/60">
              Credentials
            </span>
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
          </div>

          {/* === Email === */}
          <div className="login-fade-enter space-y-1.5">
            <label
              htmlFor="email"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Email address
            </label>
            <div
              className={`relative rounded-xl transition-all duration-200 ${
                focused === "email"
                  ? "ring-2 ring-accent/30"
                  : "ring-1 ring-border/70"
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 ${
                  focused === "email" ? "text-accent" : "text-muted-foreground/60"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-10 6L2 7" />
                </svg>
              </span>
              <input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                onFocus={() => setFocused("email")}
                onBlur={() => setFocused(null)}
                required
                placeholder="you@example.com"
                className="w-full rounded-xl border-0 bg-transparent py-2 pl-10 pr-3.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              />
            </div>
          </div>

          {/* === Password === */}
          <div className="login-fade-enter mt-3 space-y-1.5">
            <label
              htmlFor="password"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Password
            </label>
            <div
              className={`relative rounded-xl transition-all duration-200 ${
                focused === "password"
                  ? "ring-2 ring-accent/30"
                  : "ring-1 ring-border/70"
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 ${
                  focused === "password" ? "text-accent" : "text-muted-foreground/60"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onFocus={() => setFocused("password")}
                onBlur={() => setFocused(null)}
                required
                placeholder="••••••••"
                className="w-full rounded-xl border-0 bg-transparent py-2 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground/60 transition-colors hover:bg-background hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
                tabIndex={-1}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* === Error === */}
          {error && (
            <div
              className="error-message mt-3 flex items-start gap-2 rounded-xl border border-red-300/60 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              role="alert"
            >
              <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-[11px]">
                ⚠
              </span>
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          {/* === Submit === */}
          <button
            className="primary-button group relative mt-4 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-br from-accent to-accent/75 px-4 py-2.5 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/25 transition-all duration-200 hover:shadow-xl hover:shadow-accent/35 focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-card active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:shadow-lg"
            type="submit"
            disabled={loading}
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
            />
            <span className="relative flex items-center gap-2">
              {loading ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
                    →
                  </span>
                </>
              )}
            </span>
          </button>

          {/* === Alternative sign-in services === */}
          <div className="login-fade-enter mt-4">
            <div className="mb-2.5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground/60">
                More ways to sign in
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { name: "Google", mark: "G", style: "font-bold text-[#4285F4]" },
                { name: "Microsoft", mark: "▦", style: "font-bold text-[#00A4EF]" },
                { name: "Apple", mark: "●", style: "font-bold text-foreground" },
                { name: "GitHub", mark: "⌘", style: "font-bold text-foreground" },
                { name: "Facebook", mark: "f", style: "font-bold text-[#1877F2]" },
                { name: "LinkedIn", mark: "in", style: "font-bold text-[#0A66C2]" },
              ].map((provider) => (
                <button
                  key={provider.name}
                  type="button"
                  disabled
                  aria-disabled="true"
                  title={provider.name + " sign-in setup is not connected yet"}
                  className="flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-2 py-1.5 text-[11px] font-semibold text-muted-foreground/70 opacity-75 transition-colors disabled:cursor-not-allowed"
                >
                  <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center text-sm ${provider.style}`}>
                    {provider.mark}
                  </span>
                  <span>{provider.name}</span>
                  <span className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground/50">Soon</span>
                </button>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                { name: "Phone OTP", mark: "↗" },
                { name: "Email OTP", mark: "✉" },
                { name: "Passkey", mark: "◇" },
              ].map((method) => (
                <button
                  key={method.name}
                  type="button"
                  disabled
                  aria-disabled="true"
                  title={method.name + " sign-in setup is not connected yet"}
                  className="flex min-h-8 flex-col items-center justify-center gap-0.5 rounded-lg border border-border/70 bg-background/60 px-1.5 py-1 text-[9px] font-semibold text-muted-foreground/70 opacity-75 disabled:cursor-not-allowed"
                >
                  <span aria-hidden="true" className="text-sm">{method.mark}</span>
                  <span>{method.name}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-center text-[9px] leading-relaxed text-muted-foreground/55">
              Additional sign-in methods will be available after provider setup.
            </p>
          </div>

          {/* === Footer === */}
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground/60">
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Secured · Aether account access</span>
          </div>
        </form>
          </div>
        </section>
      </div>
    </main>
  );
}