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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2">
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
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2 shadow-sm ring-1 ring-border">
                <img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-foreground">Aether</span>
            </div>

            <div className="mb-8">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">Welcome back</h1>
              <p className="mt-2 text-sm text-muted-foreground">Enter your Aether account details to continue.</p>
            </div>

            <div className="mb-6">
              <p className="mb-3 text-sm font-medium text-foreground">Choose sign-in method</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex min-h-[68px] items-center gap-2.5 rounded-xl border border-emerald-700/40 bg-emerald-50/70 px-3 py-2.5 ring-1 ring-emerald-700/10 dark:bg-emerald-950/20">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-emerald-900 dark:text-emerald-100">Password</span>
                    <span className="mt-0.5 block text-[10px] text-emerald-800/75 dark:text-emerald-200/70">Available now</span>
                  </span>
                </div>
                <div aria-disabled="true" className="flex min-h-[68px] items-center gap-2.5 rounded-xl border border-border bg-card/60 px-3 py-2.5 opacity-65">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg></span>
                  <span className="min-w-0"><span className="block text-xs font-semibold text-foreground">Email OTP</span><span className="mt-0.5 block text-[10px] text-muted-foreground">Setup required</span></span>
                </div>
                <div aria-disabled="true" className="flex min-h-[68px] items-center gap-2.5 rounded-xl border border-border bg-card/60 px-3 py-2.5 opacity-65">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4"/></svg></span>
                  <span className="min-w-0"><span className="block text-xs font-semibold text-foreground">Phone OTP</span><span className="mt-0.5 block text-[10px] text-muted-foreground">Setup required</span></span>
                </div>
                <div aria-disabled="true" className="flex min-h-[68px] items-center gap-2.5 rounded-xl border border-border bg-card/60 px-3 py-2.5 opacity-65">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a7 7 0 0 0-7 7v2a3 3 0 0 0 3 3h1v-5H8a4 4 0 0 1 8 0h-1v5h1a3 3 0 0 0 3-3v-2a7 7 0 0 0-7-7Z"/><path d="M16 18c-.8 1-2.1 1.5-4 1.5"/></svg></span>
                  <span className="min-w-0"><span className="block text-xs font-semibold text-foreground">Passkey</span><span className="mt-0.5 block text-[10px] text-muted-foreground">Setup required</span></span>
                </div>
                <div aria-disabled="true" className="flex min-h-[68px] items-center gap-2.5 rounded-xl border border-border bg-card/60 px-3 py-2.5 opacity-65">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="7.5" cy="15.5" r="3.5"/><path d="m10 13 9-9 2 2-2 2 2 2-3 3-2-2-4 4"/></svg></span>
                  <span className="min-w-0"><span className="block text-xs font-semibold text-foreground">Security key</span><span className="mt-0.5 block text-[10px] text-muted-foreground">Coming later</span></span>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">Only password sign-in is currently connected. Other methods will become available after their authentication services are configured.</p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <div className="space-y-2">
                <label htmlFor="email" className="block text-sm font-medium text-foreground">Email address</label>
                <div className="aether-auth-field flex items-center gap-3 rounded-xl border px-4">
                  <span className="aether-auth-field-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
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
                    className="h-[50px] w-full border-0 bg-transparent text-[14px] font-medium tracking-[0.01em] text-foreground outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/65"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="password" className="block text-sm font-medium text-foreground">Password</label>
                  <span aria-disabled="true" title="Password recovery will be available later" className="cursor-not-allowed text-xs font-semibold text-emerald-700/70 dark:text-emerald-300/70">Forgot password?</span>
                </div>
                <div className="aether-auth-field flex items-center gap-3 rounded-xl border px-4">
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
                    className="h-11 w-full border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/65"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="aether-auth-password-toggle ml-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showPassword ? "Hide" : "Show"}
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
                className="aether-auth-submit flex min-h-11 w-full items-center justify-center rounded-lg bg-[#08734b] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
              <p className="mt-5 text-sm text-muted-foreground">New to Aether? <span aria-disabled="true" title="Account creation will be available later" className="cursor-not-allowed font-semibold text-emerald-700/70 dark:text-emerald-300/70">Create an account</span></p>
              <p className="mt-5 text-[11px] text-muted-foreground/60">Secure access to your Aether workspace</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}