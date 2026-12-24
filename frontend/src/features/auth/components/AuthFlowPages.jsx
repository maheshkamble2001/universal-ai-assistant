import { Link, useParams } from "react-router-dom";

function AuthFrame({ eyebrow, title, description, children, footer }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-5 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-lime-500/10 blur-3xl" />
      </div>
      <section className="relative z-10 w-full max-w-[440px] rounded-2xl border border-border bg-card/95 p-6 shadow-xl shadow-emerald-950/5 sm:p-9">
        <Link to="/login" className="mb-8 inline-flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2 shadow-sm ring-1 ring-border"><img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" /></span>
          <span className="text-lg font-semibold tracking-tight text-foreground">Aether</span>
        </Link>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="mt-7">{children}</div>
        {footer ? <div className="mt-7 border-t border-border pt-5 text-center text-sm text-muted-foreground">{footer}</div> : null}
      </section>
    </main>
  );
}
function Field({ label, type = "text", placeholder, autoComplete }) {
  return <label className="block space-y-2"><span className="text-sm font-medium text-foreground">{label}</span><input type={type} placeholder={placeholder} autoComplete={autoComplete} className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>;
}
const disabledAction = "cursor-not-allowed opacity-70";

export function SignupPage() {
  return <AuthFrame eyebrow="Create your account" title="Join Aether" description="Create one account to access your personal workspace and Aether tools." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <form className="space-y-4" onSubmit={event => event.preventDefault()}>
      <Field label="Full name" placeholder="Enter your full name" autoComplete="name" />
      <Field label="Email address" type="email" placeholder="you@example.com" autoComplete="email" />
      <Field label="Password" type="password" placeholder="Create a password" autoComplete="new-password" />
      <Field label="Confirm password" type="password" placeholder="Re-enter your password" autoComplete="new-password" />
      <label className="flex items-start gap-2.5 text-xs leading-5 text-muted-foreground"><input type="checkbox" className="mt-1 accent-emerald-700" /><span>I agree to the Terms of Service and Privacy Policy.</span></label>
      <button type="button" title="Signup will be enabled when authentication functionality is implemented" className={`flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white ${disabledAction}`}>Create account <span className="ml-2 text-xs font-normal text-white/75">— coming soon</span></button>
      <Link to="/verify-email" className="block text-center text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300">Preview email verification screen</Link>
    </form>
  </AuthFrame>;
}
export function ForgotPasswordPage() {
  return <AuthFrame eyebrow="Account recovery" title="Forgot your password?" description="Enter the email address associated with your Aether account. Secure recovery will be connected in the functionality phase." footer={<>Remember your password? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign in</Link></>}>
    <form className="space-y-5" onSubmit={event => event.preventDefault()}><Field label="Email address" type="email" placeholder="you@example.com" autoComplete="email" /><button type="button" title="Password recovery will be enabled later" className={`flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white ${disabledAction}`}>Send reset instructions <span className="ml-2 text-xs font-normal text-white/75">— coming soon</span></button><Link to="/reset-password" className="block text-center text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300">Preview reset password screen</Link></form>
  </AuthFrame>;
}
export function ResetPasswordPage() {
  return <AuthFrame eyebrow="Secure your account" title="Create a new password" description="Choose a strong password and confirm it. Reset-token validation and saving will be connected later." footer={<>Return to <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">sign in</Link></>}>
    <form className="space-y-4" onSubmit={event => event.preventDefault()}><Field label="New password" type="password" placeholder="Enter new password" autoComplete="new-password" /><Field label="Confirm new password" type="password" placeholder="Confirm new password" autoComplete="new-password" /><button type="button" title="Password reset will be enabled later" className={`h-12 w-full rounded-xl bg-[#08734b] text-sm font-semibold text-white ${disabledAction}`}>Save new password — coming soon</button></form>
  </AuthFrame>;
}
export function VerifyEmailPage() {
  return <AuthFrame eyebrow="Email verification" title="Check your inbox" description="The verification code entry and resend actions are visual placeholders until signup is connected." footer={<>Already verified? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Continue to sign in</Link></>}>
    <div className="space-y-5"><div className="rounded-xl border border-border bg-background p-4 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-xl text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">✉</div><p className="mt-3 text-sm font-semibold text-foreground">Enter verification code</p><p className="mt-1 text-xs text-muted-foreground">We’ll send a code to your registered email.</p><div className="mt-4 grid grid-cols-6 gap-2">{Array.from({length:6},(_,i)=><div key={i} className="flex h-11 items-center justify-center rounded-lg border border-border bg-card text-sm text-muted-foreground">—</div>)}</div></div><button type="button" title="Email verification will be enabled later" className={`h-12 w-full rounded-xl bg-[#08734b] text-sm font-semibold text-white ${disabledAction}`}>Verify email — coming soon</button><p className="text-center text-xs text-muted-foreground">Didn’t receive the code? <span className="font-semibold">Resend code</span></p></div>
  </AuthFrame>;
}


const signInMethodDetails = {
  google: { title: "Continue with Google", label: "Google account", description: "Use your Google account to securely access Aether.", field: "Email address", placeholder: "you@gmail.com", action: "Continue with Google", icon: "G" },
  microsoft: { title: "Continue with Microsoft", label: "Microsoft account", description: "Use your Microsoft work, school or personal account.", field: "Email address", placeholder: "you@outlook.com", action: "Continue with Microsoft", icon: "M" },
  apple: { title: "Continue with Apple", label: "Apple Account", description: "Use your Apple Account to sign in to Aether.", field: "Apple Account email", placeholder: "you@example.com", action: "Continue with Apple", icon: "A" },
  github: { title: "Continue with GitHub", label: "GitHub account", description: "Connect with your GitHub identity.", field: "GitHub username or email", placeholder: "Username or email", action: "Continue with GitHub", icon: "⌘" },
  facebook: { title: "Continue with Facebook", label: "Facebook account", description: "Use your Facebook account to access Aether.", field: "Email or phone", placeholder: "Email or phone number", action: "Continue with Facebook", icon: "f" },
  linkedin: { title: "Continue with LinkedIn", label: "LinkedIn account", description: "Use your LinkedIn identity to access Aether.", field: "Email address", placeholder: "you@example.com", action: "Continue with LinkedIn", icon: "in" },
  "email-otp": { title: "Sign in with Email OTP", label: "Email verification", description: "Enter your email address. A one-time verification code step will follow when this service is connected.", field: "Email address", placeholder: "you@example.com", action: "Send email code", icon: "✉" },
  "phone-otp": { title: "Sign in with Phone OTP", label: "Phone verification", description: "Enter your mobile number. Phone verification will be connected in a later phase.", field: "Mobile number", placeholder: "+91 98765 43210", action: "Send phone code", icon: "☎" },
  passkey: { title: "Sign in with Passkey", label: "Device authentication", description: "Passkeys can use your device biometrics, screen lock or security PIN.", field: "Account email (optional)", placeholder: "you@example.com", action: "Continue with passkey", icon: "◉" },
  "security-key": { title: "Sign in with Security Key", label: "Hardware authentication", description: "Use a registered hardware security key. Device registration and verification are not active yet.", field: "Account email", placeholder: "you@example.com", action: "Continue with security key", icon: "⚿" },
};

export function AlternativeSignInPage() {
  const { method } = useParams();
  const detail = signInMethodDetails[method];
  if (!detail) return <AuthFrame eyebrow="Sign-in method" title="Method not found" description="Choose a supported sign-in method from the Aether login page." footer={<Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign in</Link>}><Link to="/login" className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Return to login</Link></AuthFrame>;
  return <AuthFrame eyebrow={detail.label} title={detail.title} description={detail.description} footer={<>Want to use another method? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to all sign-in options</Link></>}>
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-lg font-semibold text-foreground">{detail.icon}</span><div><p className="text-sm font-semibold text-foreground">{detail.label}</p><p className="text-xs text-muted-foreground">UI preview · Setup required</p></div></div>
      <label className="block space-y-2"><span className="text-sm font-medium text-foreground">{detail.field}</span><input type={method === "phone-otp" ? "tel" : "text"} placeholder={detail.placeholder} autoComplete="username" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {#if method === "passkey"}
      <div className="rounded-xl border border-dashed border-border bg-background p-4 text-center"><p className="text-sm font-medium text-foreground">Your device will request biometric or PIN confirmation</p><p className="mt-1 text-xs text-muted-foreground">This is a visual preview. No device prompt will be opened.</p></div>
      {:else if method === "security-key"}
      <div className="rounded-xl border border-dashed border-border bg-background p-4 text-center"><p className="text-sm font-medium text-foreground">Insert or connect your security key</p><p className="mt-1 text-xs text-muted-foreground">Hardware key detection is not connected.</p></div>
      {:else}
      <div className="rounded-xl border border-border bg-background p-3 text-xs leading-5 text-muted-foreground">The next verification or provider authorization step will appear here after setup.</div>
      {/if}
      <button type="button" disabled title="This sign-in method will be enabled in the authentication functionality phase" className="h-12 w-full cursor-not-allowed rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white opacity-70">{detail.action} · Coming soon</button>
      <p className="text-center text-[11px] text-muted-foreground">No credentials are submitted or stored on this preview page.</p>
    </div>
  </AuthFrame>;
}
