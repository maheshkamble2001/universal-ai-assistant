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

        /* 3D login experience: decorative depth stays behind the form. */
        .login-form-stage { isolation: isolate; perspective: 1400px; }
        .login-card-3d {
          transform: perspective(1400px) rotateX(0deg) rotateY(0deg) translateZ(0);
          transform-style: preserve-3d;
          transition: transform 420ms cubic-bezier(.2,.75,.25,1), box-shadow 420ms ease, border-color 300ms ease;
          will-change: transform;
        }
        .login-card-3d:hover {
          transform: perspective(1400px) rotateX(1.15deg) rotateY(-1.15deg) translateY(-3px);
          border-color: color-mix(in srgb, var(--login-primary) 38%, var(--border));
          box-shadow: 0 34px 100px -32px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.12);
        }
        .login-card-3d::before {
          position: absolute; inset: 0; border-radius: inherit; content: "";
          pointer-events: none; opacity: .55;
          background: linear-gradient(125deg, rgba(255,255,255,.13), transparent 28%, transparent 70%, rgba(16,185,129,.08));
          transform: translateZ(2px);
        }
        .login-brand-3d {
          transform: translateZ(24px);
          box-shadow: 0 12px 24px rgba(6,78,59,.18), 0 3px 0 rgba(6,78,59,.12);
          transition: transform 350ms cubic-bezier(.2,.8,.2,1), box-shadow 350ms ease;
        }
        .login-card-3d:hover .login-brand-3d {
          transform: translateZ(34px) rotateX(-5deg) rotateY(7deg);
          box-shadow: 0 18px 30px rgba(6,78,59,.22), 0 5px 0 rgba(6,78,59,.12);
        }
        .login-card-3d input { transition: transform 220ms ease, background-color 220ms ease; }
        .login-card-3d input:focus { transform: translateZ(5px); }
        .login-card-3d .primary-button { transform: translateZ(10px); transform-style: preserve-3d; }
        .login-card-3d .primary-button:hover:not(:disabled) { box-shadow: 0 13px 28px color-mix(in srgb, var(--login-primary) 28%, transparent), inset 0 1px 0 rgba(255,255,255,.22); }
        .login-depth-scene { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: -1; }
        .login-depth-orb {
          position: absolute; border-radius: 999px; transform-style: preserve-3d;
          border: 1px solid rgba(16,185,129,.24);
          background: radial-gradient(circle at 32% 28%, rgba(167,243,208,.34), rgba(16,185,129,.09) 38%, rgba(6,78,59,.02) 72%);
          box-shadow: inset -12px -16px 28px rgba(6,78,59,.12), 0 24px 70px rgba(16,185,129,.08);
          backdrop-filter: blur(2px);
        }
        .login-depth-orb-one { width: 190px; height: 190px; top: 9%; right: 7%; animation: loginOrbDrift 12s ease-in-out infinite; }
        .login-depth-orb-two { width: 86px; height: 86px; bottom: 12%; left: 8%; animation: loginOrbDrift 9s ease-in-out -2s infinite reverse; }
        .login-depth-ring {
          position: absolute; width: 280px; height: 280px; top: 50%; right: -110px;
          border: 1px solid rgba(16,185,129,.16); border-radius: 50%;
          transform: translateY(-50%) rotateX(68deg) rotateZ(-24deg);
          box-shadow: 0 0 35px rgba(16,185,129,.07), inset 0 0 25px rgba(16,185,129,.05);
          animation: loginRingTurn 28s linear infinite;
        }
        @keyframes loginOrbDrift {
          0%,100% { transform: translate3d(0,0,0) rotateX(0) rotateY(0); }
          50% { transform: translate3d(-18px,22px,34px) rotateX(14deg) rotateY(-18deg); }
        }
        @keyframes loginRingTurn { to { rotate: 360deg; } }
        .login-input-shell:focus-within {
          box-shadow: 0 0 0 4px color-mix(in srgb, var(--login-primary) 10%, transparent), 0 10px 24px rgba(16,185,129,.08);
          border-color: color-mix(in srgb, var(--login-primary) 48%, var(--border));
        }
        .login-floating-label {
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
        }
        .login-floating-label-raised {
          top: 8px;
          transform: translateY(0) scale(.92);
          color: color-mix(in srgb, var(--login-primary) 78%, currentColor);
        }
        .login-input-shell input {
          min-height: 3.45rem;
          outline: none;
        }
        .login-input-shell input:focus-visible {
          outline: none;
        }
        @media (max-width: 640px) {
          .login-depth-orb-one { width: 125px; height: 125px; right: -28px; top: 12%; }
          .login-depth-orb-two { width: 58px; height: 58px; left: -12px; bottom: 10%; }
          .login-depth-ring { width: 190px; height: 190px; right: -110px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .login-card-3d, .login-brand-3d, .login-depth-orb, .login-depth-ring,
          .login-card-3d input { animation: none !important; transition: none !important; }
          .login-card-3d:hover, .login-card-3d:hover .login-brand-3d { transform: none; }
        }
        .login-page { height: 100dvh; min-height: 0; overflow: hidden; }
        .login-page > .relative.z-10 { height: 100%; min-height: 0; }
        .login-page .login-card { max-height: 100%; }
        @media (max-height: 720px) {
          .login-page .login-card { padding: 0.75rem; }
          .login-page .login-brand { width: 2.5rem; height: 2.5rem; border-radius: 0.75rem; }
          .login-page .login-card .login-fade-enter.my-3 { margin-top: 0.5rem; margin-bottom: 0.5rem; }
          .login-page .login-card .login-fade-enter.mt-4 { margin-top: 0.5rem; }
          .login-page .login-card .primary-button { margin-top: 0.65rem; padding-top: 0.55rem; padding-bottom: 0.55rem; }
          .login-page .login-card .login-fade-enter.mt-4 > .mb-2\.5 { margin-bottom: 0.35rem; }
          .login-page .login-card .login-fade-enter.mt-4 .mt-1\.5 { margin-top: 0.25rem; }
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

        <section className="login-form-stage relative flex h-full min-h-0 items-center justify-center overflow-hidden px-3 py-3 sm:px-5 lg:px-7 xl:px-10">
          <div aria-hidden="true" className="login-depth-scene"><div className="login-depth-orb login-depth-orb-one" /><div className="login-depth-orb login-depth-orb-two" /><div className="login-depth-ring" /></div>
          <div className="login-card-enter relative w-full max-w-[440px]">
            <div aria-hidden="true" className="absolute -inset-3 rounded-[32px] bg-gradient-to-br from-emerald-500/10 via-transparent to-lime-400/10 blur-2xl" />
        <form
          className="login-card login-card-3d relative w-full rounded-[26px] border border-border/70 bg-card/95 p-5 shadow-[0_28px_90px_-30px_rgba(0,0,0,0.28)] backdrop-blur-2xl sm:p-7 dark:shadow-[0_28px_90px_-30px_rgba(0,0,0,0.7)]"
          onSubmit={handleSubmit}
          noValidate
        >
          {/* === Brand === */}
          <div className="login-fade-enter flex flex-col items-center text-center">
            <div className="login-brand login-brand-3d group relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-[16px] bg-white p-2 shadow-lg shadow-emerald-900/20 ring-1 ring-emerald-700/15 transition-transform duration-300 hover:scale-105 dark:bg-emerald-950">
              <img src="/aether-mark.svg" alt="Aether logo" className="h-full w-full object-contain" />
            </div>

            <p className="mt-3 text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground/70">
              Aether AI Assistant
            </p>

            <h1 className="login-shimmer-text mt-1.5 text-[1.7rem] font-bold leading-tight tracking-tight">
              Sign in to Aether
            </h1>

            <p className="page-description mt-1 max-w-[300px] text-xs leading-relaxed text-muted-foreground">
              Access your Aether account to continue.
            </p>
          </div>

          {/* === Divider === */}
          <div className="login-fade-enter my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground/60">
              Credentials
            </span>
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
          </div>

          {/* === Email === */}
          <div className="login-fade-enter">
            <div
              className={`login-input-shell relative min-h-14 rounded-2xl border border-border/50 bg-background/45 transition-all duration-200 ${
                focused === "email"
                  ? "ring-2 ring-accent/30"
                  : "ring-1 ring-border/70"
              }`}
            >
              <label
                htmlFor="email"
                className={`login-floating-label absolute left-11 z-10 origin-left text-[10px] font-semibold tracking-wide text-muted-foreground/75 transition-all duration-200 ${
                  focused === "email" || email ? "login-floating-label-raised" : ""
                }`}
              >
                Email address
              </label>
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
                className="w-full rounded-2xl border-0 bg-transparent px-4 pb-2 pt-6 pl-11 text-sm text-foreground placeholder:text-transparent focus:outline-none"
              />
            </div>
          </div>

          {/* === Password === */}
          <div className="login-fade-enter mt-4">
            <div
              className={`login-input-shell relative min-h-14 rounded-2xl border border-border/50 bg-background/45 transition-all duration-200 ${
                focused === "password"
                  ? "ring-2 ring-accent/30"
                  : "ring-1 ring-border/70"
              }`}
            >
              <label
                htmlFor="password"
                className={`login-floating-label absolute left-11 z-10 origin-left text-[10px] font-semibold tracking-wide text-muted-foreground/75 transition-all duration-200 ${
                  focused === "password" || password ? "login-floating-label-raised" : ""
                }`}
              >
                Password
              </label>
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
                className="w-full rounded-2xl border-0 bg-transparent px-4 pb-2 pt-6 pl-11 pr-12 text-sm text-foreground placeholder:text-transparent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2.5 text-muted-foreground/65 transition-colors hover:bg-muted hover:text-foreground"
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
            className="primary-button group relative mt-5 flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-br from-accent to-accent/75 px-4 py-3 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-accent/30 focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-card active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:shadow-lg"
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

          <div className="login-fade-enter mt-5 text-center">
            <p className="text-xs leading-relaxed text-muted-foreground">Want to use Google, Microsoft, Apple or another sign-in method?</p>
            <p className="mt-1 text-[11px] text-muted-foreground/70">You can manage additional sign-in methods from Profile → Security after signing in.</p>
          </div>

          {/* === Footer === */}
          <div className="mt-4 flex items-center justify-center gap-1.5 border-t border-border/50 pt-3 text-[10px] font-medium text-muted-foreground/60">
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