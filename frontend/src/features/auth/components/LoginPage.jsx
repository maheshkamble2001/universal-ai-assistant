import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
        .aether-auth-showcase {
          background:
            radial-gradient(circle at 12% 12%, rgba(110,231,183,.16), transparent 28%),
            radial-gradient(circle at 88% 82%, rgba(163,230,53,.12), transparent 30%),
            #082b1d;
        }
        .aether-auth-preview {
          box-shadow: 0 28px 80px -38px rgba(0,0,0,.55);
          transform: rotate(-1.2deg);
          transition: transform 350ms ease, box-shadow 350ms ease;
        }
        .aether-auth-preview:hover {
          transform: rotate(0deg) translateY(-3px);
          box-shadow: 0 34px 90px -38px rgba(0,0,0,.62);
        }
        .aether-auth-field {
          min-height: 52px;
          border-color: var(--login-border);
          background: var(--login-card);
          transition: border-color 160ms ease, box-shadow 160ms ease, background 160ms ease, transform 160ms ease;
        }
        .aether-auth-field:focus-within {
          border-color: #16845b;
          box-shadow: 0 0 0 4px rgba(22,132,91,.10), 0 2px 8px rgba(8,80,54,.05);
          background: var(--card);
        }
        .aether-auth-field input {
          min-width: 0;
          outline: none;
        }
        .aether-auth-field input::placeholder {
          color: #94a3b8;
        }
        .aether-auth-field input:-webkit-autofill {
          -webkit-box-shadow: 0 0 0 1000px var(--card) inset;
          -webkit-text-fill-color: var(--foreground);
          border-radius: 6px;
        }
        .aether-auth-field-icon {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          color: #94a3b8;
          transition: color 160ms ease;
        }
        .aether-auth-field:focus-within .aether-auth-field-icon {
          color: #16845b;
        }
        .aether-auth-password-toggle {
          flex: 0 0 auto;
          border: 1px solid transparent;
          transition: color 160ms ease, background 160ms ease, border-color 160ms ease;
        }
        .aether-auth-password-toggle:hover {
          border-color: #d1fae5;
          background: #ecfdf5;
          color: #047857;
        }
        .aether-auth-password-toggle:focus-visible {
          outline: 2px solid rgba(22,132,91,.55);
          outline-offset: 2px;
        }
        .dark .aether-auth-password-toggle:hover {
          border-color: rgba(52,211,153,.25);
          background: rgba(6,78,59,.35);
          color: #a7f3d0;
        }
        .aether-auth-method {
          min-width: 0;
          box-shadow: 0 1px 2px rgba(15,23,42,.025);
          transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease, transform 160ms ease;
        }
        .aether-auth-method:hover {
          transform: translateY(-1px);
          box-shadow: 0 5px 14px rgba(8,80,54,.07);
        }
        .aether-auth-methods {
          padding-bottom: .1rem;
        }
        .aether-auth-social-card {
          min-height: 56px;
        }
        .aether-auth-social-mark {
          letter-spacing: -.035em;
          line-height: 1;
        }
        .aether-auth-social-card:active {
          transform: translateY(0);
        }
        .aether-auth-otp-card {
          min-height: 56px;
        }
        .aether-auth-otp-mark {
          line-height: 1;
        }
        .aether-auth-otp-card:active {
          transform: translateY(0);
        }
        .aether-auth-device-card {
          min-height: 56px;
        }
        .aether-auth-device-mark {
          line-height: 1;
        }
        .aether-auth-device-card:active {
          transform: translateY(0);
        }
        .aether-auth-methods-heading {
          min-height: 38px;
        }
        .aether-auth-methods-title {
          line-height: 1.35;
        }
        .aether-auth-methods-subtitle {
          max-width: 28rem;
        }
        .aether-auth-methods-count {
          line-height: 1.2;
          letter-spacing: 0.01em;
        }
        .aether-auth-setup-label {
          min-height: 20px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          white-space: nowrap;
        }
        @media (max-width: 380px) {
          .aether-auth-method { gap: .4rem; padding-inline: .55rem; }
          .aether-auth-method > span:last-child { font-size: 8px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .aether-auth-method { transition: none !important; }
          .aether-auth-method:hover { transform: none; }
        }
        .aether-auth-submit {
          transition: transform 160ms ease, box-shadow 160ms ease, background 160ms ease;
        }
        .aether-auth-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 9px 20px rgba(8,80,54,.18);
        }
        @media (max-width: 1023px) {
          .aether-auth-showcase { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .aether-auth-preview, .aether-auth-field, .aether-auth-submit { transition: none !important; }
          .aether-auth-preview:hover, .aether-auth-submit:hover:not(:disabled) { transform: none; }
        }
      `}</style>

      <div className="relative z-10 grid h-full min-h-0 w-full grid-cols-1 lg:grid-cols-[1.02fr_0.98fr]">
        <section className="aether-auth-showcase relative hidden h-full min-h-0 overflow-hidden px-10 py-9 text-white lg:flex lg:flex-col xl:px-16 xl:py-12">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.28) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.28) 1px, transparent 1px)", backgroundSize: "48px 48px", maskImage: "linear-gradient(to bottom, black, transparent 82%)" }} />
          <div className="relative flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center">
              <img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" />
            </div>
            <span className="text-lg font-semibold tracking-tight">Aether</span>
          </div>

          <div className="relative my-auto max-w-xl py-10">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/80">A workspace that grows with you</p>
            <h2 className="mt-5 max-w-lg text-4xl font-semibold leading-[1.12] tracking-tight xl:text-5xl">
              Think clearly. <span className="text-emerald-300">Create freely.</span> Evolve continuously.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-emerald-50/70">
              Bring your ideas, knowledge and work together in one intelligent workspace.
            </p>

            <div className="aether-auth-preview mt-10 max-w-[520px] rounded-2xl border border-white/15 bg-[#f8faf9] p-3 text-slate-800 sm:p-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold">Your workspace</p>
                    <p className="text-[9px] text-slate-400">Aether overview</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-medium text-emerald-700">All systems ready</span>
              </div>
              <div className="grid grid-cols-[1fr_1.15fr] gap-3 pt-3">
                <div className="space-y-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[9px] text-slate-400">Today’s focus</p>
                    <p className="mt-1 text-xs font-semibold">Ideas into progress</p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-[72%] rounded-full bg-emerald-600" /></div>
                    <p className="mt-1 text-[9px] text-slate-400">72% momentum</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[9px] text-slate-400">Quick access</p>
                    <div className="mt-2 flex gap-1.5"><span className="h-5 w-5 rounded-md bg-emerald-100"/><span className="h-5 w-5 rounded-md bg-lime-100"/><span className="h-5 w-5 rounded-md bg-slate-100"/></div>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between"><p className="text-[9px] font-semibold">Recent activity</p><span className="text-[9px] text-emerald-700">View all</span></div>
                  <div className="mt-3 space-y-3">
                    <div className="flex items-center gap-2"><span className="h-6 w-6 rounded-lg bg-emerald-100"/><div className="min-w-0 flex-1"><div className="h-1.5 w-3/4 rounded bg-slate-200"/><div className="mt-1.5 h-1 w-1/2 rounded bg-slate-100"/></div></div>
                    <div className="flex items-center gap-2"><span className="h-6 w-6 rounded-lg bg-amber-100"/><div className="min-w-0 flex-1"><div className="h-1.5 w-2/3 rounded bg-slate-200"/><div className="mt-1.5 h-1 w-1/3 rounded bg-slate-100"/></div></div>
                    <div className="flex items-center gap-2"><span className="h-6 w-6 rounded-lg bg-sky-100"/><div className="min-w-0 flex-1"><div className="h-1.5 w-4/5 rounded bg-slate-200"/><div className="mt-1.5 h-1 w-2/5 rounded bg-slate-100"/></div></div>
                  </div>
                  <div className="mt-4 rounded-lg bg-emerald-50 px-2.5 py-2"><p className="text-[9px] font-medium text-emerald-800">One space. More possibilities.</p></div>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center gap-3 text-xs text-emerald-50/65">
              <span className="flex -space-x-2"><span className="h-7 w-7 rounded-full border-2 border-[#082b1d] bg-emerald-200"/><span className="h-7 w-7 rounded-full border-2 border-[#082b1d] bg-lime-200"/><span className="h-7 w-7 rounded-full border-2 border-[#082b1d] bg-teal-100"/></span>
              <span>Built around human potential</span>
            </div>
          </div>

          <div className="relative flex items-center justify-between gap-4 text-[10px] text-emerald-100/50">
            <span>मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास.</span>
            <span>© Aether</span>
          </div>
        </section>

        <section className="flex h-full min-h-0 items-center justify-center overflow-y-auto bg-background px-5 py-8 sm:px-10 lg:px-12 xl:px-20">
          <div className="w-full max-w-[400px]">
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center">
                <img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-foreground">Aether</span>
            </div>

            <div className="mb-8">
              <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.035em] text-foreground">Welcome back</h1>
              <p className="mt-2.5 max-w-sm text-[13px] leading-6 text-muted-foreground">Enter your Aether account details to continue.</p>
            </div>

            <div className="aether-auth-methods mb-7">
              <div className="aether-auth-methods-heading mb-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="aether-auth-methods-title text-sm font-semibold tracking-[-0.01em] text-foreground">Other ways to sign in</p>
                  <p className="aether-auth-methods-subtitle mt-1 text-[11px] leading-4 text-muted-foreground">Choose a provider or passwordless method</p>
                </div>
                <span className="aether-auth-methods-count shrink-0 rounded-full border border-emerald-700/15 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-emerald-800 dark:border-emerald-300/15 dark:bg-emerald-950/35 dark:text-emerald-200">10 methods</span>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Social accounts</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ["google","Google","G"], ["microsoft","Microsoft","M"],
                      ["apple","Apple","A"], ["github","GitHub","⌘"],
                      ["facebook","Facebook","f"], ["linkedin","LinkedIn","in"],
                    ].map(([method,label,mark]) => (
                      <Link key={method} to={`/sign-in/${method}`} className="aether-auth-method aether-auth-social-card group flex min-h-[56px] min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 transition hover:border-emerald-700/45 hover:bg-emerald-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/30 dark:hover:bg-emerald-950/20">
                        <span className="aether-auth-social-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/70 text-[13px] font-bold text-foreground transition group-hover:border-emerald-700/20 group-hover:bg-emerald-100 group-hover:text-emerald-800 dark:group-hover:bg-emerald-900/50 dark:group-hover:text-emerald-200" aria-hidden="true">{mark}</span>
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">{label}</span>
                        <span className="aether-auth-setup-label shrink-0 rounded-md border border-border/80 bg-muted/50 px-1.5 py-1 text-[9px] font-semibold leading-none tracking-[0.01em] text-muted-foreground">Setup</span>
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">One-time code</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ["email-otp","Email OTP","✉"], ["phone-otp","Phone OTP","☎"],
                    ].map(([method,label,mark]) => (
                      <Link key={method} to={`/sign-in/${method}`} className="aether-auth-method aether-auth-otp-card group flex min-h-[56px] min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 transition hover:border-emerald-700/45 hover:bg-emerald-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/30 dark:hover:bg-emerald-950/20">
                        <span className="aether-auth-otp-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/70 text-[14px] text-foreground transition group-hover:border-emerald-700/20 group-hover:bg-emerald-100 group-hover:text-emerald-800 dark:group-hover:bg-emerald-900/50 dark:group-hover:text-emerald-200" aria-hidden="true">{mark}</span>
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">{label}</span>
                        <span className="shrink-0 text-[9px] font-medium text-muted-foreground">Setup</span>
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Device security</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ["passkey","Passkey","◉"], ["security-key","Security Key","⚿"],
                    ].map(([method,label,mark]) => (
                      <Link key={method} to={`/sign-in/${method}`} className="aether-auth-method aether-auth-device-card group flex min-h-[56px] min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 transition hover:border-emerald-700/45 hover:bg-emerald-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/30 dark:hover:bg-emerald-950/20">
                        <span className="aether-auth-device-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/70 text-[14px] text-foreground transition group-hover:border-emerald-700/20 group-hover:bg-emerald-100 group-hover:text-emerald-800 dark:group-hover:bg-emerald-900/50 dark:group-hover:text-emerald-200" aria-hidden="true">{mark}</span>
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">{label}</span>
                        <span className="shrink-0 text-[9px] font-medium text-muted-foreground">Setup</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-3 rounded-lg bg-muted/45 px-3 py-2 text-[10px] leading-4 text-muted-foreground">These options open their dedicated sign-in screens. Authentication providers and verification services are not connected yet.</p>
            </div>

            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Or use your password</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <form id="password-login" className="space-y-5" onSubmit={handleSubmit} noValidate>
              <div className="space-y-2">
                <label htmlFor="email" className="block text-[13px] font-semibold tracking-tight text-foreground">Email address</label>
                <div className="aether-auth-field flex items-center gap-2.5 rounded-xl border px-3.5">
                  <span className="aether-auth-field-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="14" rx="2.5" />
                      <path d="m4 7 8 6 8-6" />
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
                    placeholder="Enter your email"
                    className="h-[52px] w-full border-0 bg-transparent text-[14px] font-medium tracking-[0.01em] text-foreground outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/65"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="password" className="block text-sm font-medium text-foreground">Password</label>
                  <Link to="/forgot-password" className="rounded-sm text-xs font-semibold tracking-[0.005em] text-emerald-700 underline-offset-4 transition-colors duration-150 hover:text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/45 focus-visible:ring-offset-2 dark:text-emerald-300 dark:hover:text-emerald-200">Forgot password?</Link>
                </div>
                <div className="aether-auth-field flex items-center gap-2.5 rounded-xl border px-3.5">
                  <span className="aether-auth-field-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="10" width="16" height="11" rx="2.5" />
                      <path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" />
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
                    placeholder="Enter your password"
                    className="h-[52px] w-full min-w-0 border-0 bg-transparent text-[14px] font-medium tracking-[0.01em] text-foreground outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/65"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="aether-auth-password-toggle ml-1 min-h-9 shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {showPassword ? (
                        <>
                          <path d="m3 3 18 18" />
                          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                          <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.1-2.3 3.1" />
                          <path d="M6.2 6.2C3.9 7.6 2.7 9.7 2.5 12c.5 1.3 1.6 2.8 3.7 4.2A10.4 10.4 0 0 0 12 18c1 0 1.9-.1 2.8-.4" />
                        </>
                      ) : (
                        <>
                          <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                          <circle cx="12" cy="12" r="2.5" />
                        </>
                      )}
                    </svg>
                  </button>
                </div>
              </div>

              {error && (
                <div className="error-message flex items-start gap-2 rounded-lg border border-red-300/60 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300" role="alert">
                  <span aria-hidden="true" className="mt-0.5">⚠</span>
                  <span className="min-w-0 break-words">{error}</span>
                </div>
              )}

              <button
                className="aether-auth-submit flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#08734b] px-4 py-3 text-[14px] font-semibold tracking-[0.01em] text-white shadow-[0_3px_8px_rgba(8,115,75,0.16)] hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40 focus:ring-offset-2 active:translate-y-0 active:shadow-sm disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Signing in…
                  </span>
                ) : "Sign in"}
              </button>
            </form>

            <div className="mt-7 border-t border-border pt-6 text-center">
              <p className="text-xs leading-5 text-muted-foreground">Additional sign-in methods can be managed from Profile → Security after signing in.</p>
              <p className="mt-5 text-sm text-muted-foreground">New to Aether? <Link to="/signup" className="rounded-sm font-semibold tracking-[0.005em] text-emerald-700 underline-offset-4 transition-colors duration-150 hover:text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/45 focus-visible:ring-offset-2 dark:text-emerald-300 dark:hover:text-emerald-200">Create an account</Link></p>
              <p className="mt-5 text-[11px] text-muted-foreground/60">Secure access to your Aether workspace</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}