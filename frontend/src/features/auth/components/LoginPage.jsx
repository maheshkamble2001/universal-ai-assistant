import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useAccountLogin from "../hooks/useMasterAdminLogin";
import useTheme from "../../../hooks/useTheme";
import { ApiErrorScreen } from "../../../components/common/AppFeedback";

export default function Login() {
  const navigate = useNavigate();
  const { settings } = useTheme();

  const [identifier, setIdentifier] = useState("");
  const [identifierError, setIdentifierError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const value = identifier.trim();
    if (!value) {
      setIdentifierError("Enter your username or email address to continue.");
      return;
    }
    if (value.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setIdentifierError("Enter a valid email address.");
      return;
    }
    navigate("/login/continue", { state: { identifier: value } });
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
              <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.035em] text-foreground">Welcome to Aether</h1>
              <p className="mt-2.5 max-w-sm text-[13px] leading-6 text-muted-foreground">Enter your username or email address to continue.</p>
            </div>

            <form className="space-y-4" onSubmit={handleContinue} noValidate>
              <div className="space-y-2">
                <label htmlFor="login-identifier" className="block text-[13px] font-semibold tracking-tight text-foreground">Username or email</label>
                <div className="aether-auth-field flex items-center gap-2.5 rounded-xl border px-3.5">
                  <span className="aether-auth-field-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.2 3.2-5 7-5s6.2 1.8 7 5"/></svg>
                  </span>
                  <input id="login-identifier" type="text" autoComplete="username" value={identifier} onChange={event => { setIdentifier(event.target.value); setIdentifierError(""); }} required placeholder="Enter username or email" className="h-[52px] w-full border-0 bg-transparent text-[14px] font-medium tracking-[0.01em] text-foreground outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/65" />
                </div>
                {identifierError ? <p role="alert" className="text-xs text-red-600 dark:text-red-300">{identifierError}</p> : null}
              </div>
              <button className="aether-auth-submit flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#08734b] px-4 py-3 text-[14px] font-semibold tracking-[0.01em] text-white shadow-[0_3px_8px_rgba(8,115,75,0.16)] hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40 focus:ring-offset-2" type="submit">Continue</button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Or</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Link to="/login/methods" className="flex min-h-[52px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:border-emerald-700/40 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/30 dark:hover:bg-emerald-950/20">Sign in with another method</Link>
            <div className="mt-7 border-t border-border pt-6 text-center">
              <p className="text-xs leading-5 text-muted-foreground">Use your username or email to continue with your password, or choose another sign-in method.</p>
              <p className="mt-5 text-sm text-muted-foreground">New to Aether? <Link to="/signup" className="rounded-sm font-semibold tracking-[0.005em] text-emerald-700 underline-offset-4 transition-colors duration-150 hover:text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/45 focus-visible:ring-offset-2 dark:text-emerald-300 dark:hover:text-emerald-200">Create an account</Link></p>
              <p className="mt-5 text-[11px] text-muted-foreground/60">Secure access to your Aether workspace</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export function PasswordLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const identifier = location.state?.identifier || "";
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { login, loading, error, errorDetails, clearError } = useAccountLogin();

  const isServiceFailure = Boolean(errorDetails && (Number(errorDetails.status) >= 500 || (!errorDetails.status && !errorDetails.code)));

  async function handleSubmit(event) {
    event.preventDefault();
    const authenticated = await login(identifier, password);
    if (authenticated) {
      let user = null;
      try { user = JSON.parse(sessionStorage.getItem("user") || "null"); } catch { user = null; }
      const isMasterAdmin = user?.isMasterAdmin === true || user?.isMasterAdmin === 1 || user?.isMasterAdmin === "1";
      navigate(isMasterAdmin && Number(user?.roleId) === 1 ? "/admin" : "/chat", { replace: true });
    }
  }

  if (isServiceFailure) {
    return <ApiErrorScreen error={errorDetails} onRetry={() => window.location.reload()} onDismiss={clearError} />;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <section className="w-full max-w-[440px] overflow-hidden rounded-[1.65rem] border border-border bg-card shadow-[0_24px_80px_-38px_rgba(6,46,30,.28)]">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-800 via-emerald-500 to-lime-400" />
        <div className="p-6 sm:p-9">
          <Link to="/login" className="mb-8 inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/40">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2 shadow-sm ring-1 ring-border"><img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" /></span>
            <span className="text-lg font-semibold tracking-tight text-foreground">Aether</span>
          </Link>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">Step 2 of 2</p>
          <h1 className="mt-2.5 text-[1.7rem] font-semibold leading-tight tracking-tight text-foreground sm:text-3xl">Enter your password</h1>
          <p className="mt-2.5 text-sm leading-6 text-muted-foreground">Continue securely to your Aether workspace.</p>
          <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-3">
            <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Signing in as</p><p className="mt-1 truncate text-sm font-semibold text-foreground">{identifier || "No username or email selected"}</p></div>
            <button type="button" onClick={() => navigate("/login")} className="shrink-0 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Change</button>
          </div>
          {!identifier ? <p role="alert" className="mt-4 text-xs text-amber-700 dark:text-amber-300">Please go back and enter your username or email first.</p> : null}
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Password</span><span className="flex h-12 items-center gap-2 rounded-xl border border-border bg-background px-3.5 focus-within:border-emerald-700 focus-within:ring-4 focus-within:ring-emerald-700/10"><input autoFocus name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required placeholder="Enter your password" className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none" /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground">{showPassword ? "Hide" : "Show"}</button></span></label>
            <div className="flex justify-end"><Link to="/forgot-password" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Forgot password?</Link></div>
            {error ? <div role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{error}</div> : null}
            <button type="submit" disabled={loading || !identifier} className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#08734b] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Signing in…" : "Sign in"}</button>
          </form>
          <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">Not your account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start again</Link></div>
        </div>
      </section>
    </main>
  );
}

export function SignInMethodsPage() {
  const groups = [
    { title: "Social accounts", methods: [["google","Google","G"],["microsoft","Microsoft","M"],["apple","Apple","A"],["github","GitHub","⌘"],["facebook","Facebook","f"],["linkedin","LinkedIn","in"]] },
    { title: "One-time code", methods: [["email-otp","Email OTP","✉"],["phone-otp","Phone OTP","☎"]] },
    { title: "Device security", methods: [["passkey","Passkey","◉"],["security-key","Security Key","⚿"]] },
  ];
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <section className="w-full max-w-[520px] rounded-[1.65rem] border border-border bg-card p-6 shadow-[0_24px_80px_-38px_rgba(6,46,30,.28)] sm:p-9">
        <Link to="/login" className="inline-flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2 ring-1 ring-border"><img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" /></span><span className="text-lg font-semibold text-foreground">Aether</span></Link>
        <h1 className="mt-8 text-2xl font-semibold tracking-tight text-foreground">Choose another sign-in method</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Select how you want to continue. Each method has its own screen.</p>
        <div className="mt-7 space-y-6">
          {groups.map(group => <div key={group.title}><h2 className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{group.title}</h2><div className="grid grid-cols-2 gap-2">{group.methods.map(([method,label,mark]) => <Link key={method} to={`/sign-in/${method}`} className="flex min-h-[54px] items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-semibold text-foreground transition hover:border-emerald-700/40 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/30 dark:hover:bg-emerald-950/20"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/70 text-xs">{mark}</span><span className="min-w-0 flex-1 truncate">{label}</span><span className="text-[9px] font-medium text-muted-foreground">Setup</span></Link>)}</div></div>)}
        </div>
        <Link to="/login" className="mt-7 flex min-h-11 items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50">Back to username</Link>
      </section>
    </main>
  );
}


export function SignInMethodSelectionPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const identifier = location.state?.identifier || "";
  const isEmail = identifier.includes("@");
  const methods = [
    { id: "password", title: "Continue with password", description: "Use your account password.", mark: "•••", available: true, action: () => navigate("/login/password", { state: { identifier } }) },
    ...(isEmail ? [{ id: "email-otp", title: "Continue with Email OTP", description: "Verify with a one-time code sent to your email.", mark: "✉", action: () => navigate("/sign-in/email-otp", { state: { identifier } }) }] : []),
    { id: "phone-otp", title: "Continue with Phone OTP", description: "Enter your phone number and verify with a one-time code.", mark: "☎", action: () => navigate("/sign-in/phone-otp", { state: { identifier } }) },
    { id: "passkey", title: "Continue with Passkey", description: "Use your device biometrics, screen lock or PIN.", mark: "◉", action: () => navigate("/sign-in/passkey", { state: { identifier } }) },
    { id: "security-key", title: "Continue with Security Key", description: "Use a registered hardware security key.", mark: "⚿", action: () => navigate("/sign-in/security-key", { state: { identifier } }) },
  ];

  if (!identifier) {
    return <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8"><section className="w-full max-w-[440px] rounded-2xl border border-border bg-card p-7 text-center shadow-sm"><h1 className="text-xl font-semibold text-foreground">Choose a sign-in method</h1><p className="mt-2 text-sm text-muted-foreground">Enter your username or email first.</p><button type="button" onClick={() => navigate("/login")} className="mt-6 h-11 w-full rounded-xl bg-[#08734b] text-sm font-semibold text-white">Back to username</button></section></main>;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <section className="w-full max-w-[480px] rounded-[1.65rem] border border-border bg-card p-6 shadow-[0_24px_80px_-38px_rgba(6,46,30,.28)] sm:p-9">
        <Link to="/login" className="inline-flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2 ring-1 ring-border"><img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" /></span><span className="text-lg font-semibold text-foreground">Aether</span></Link>
        <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">Choose authentication</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">How would you like to continue?</h1>
        <p className="mt-2 text-sm text-muted-foreground">Select a sign-in method for <span className="font-semibold text-foreground">{identifier}</span>.</p>
        <div className="mt-6 space-y-3">
          {methods.map(method => <button key={method.id} type="button" onClick={method.action} className="flex min-h-[76px] w-full items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 text-left transition hover:border-emerald-700/50 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/30 dark:hover:bg-emerald-950/20"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-lg font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">{method.mark}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">{method.title}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{method.description}</span></span><span className="text-lg text-muted-foreground" aria-hidden="true">›</span></button>)}
        </div>
        <div className="mt-6 border-t border-border pt-5 text-center"><button type="button" onClick={() => navigate("/login")} className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Change username or email</button></div>
        <p className="mt-4 text-center text-[10px] text-muted-foreground">Passkey, Security Key and Email OTP are preview flows until authentication services are connected.</p>
      </section>
    </main>
  );
}
