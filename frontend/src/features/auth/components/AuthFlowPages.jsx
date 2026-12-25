import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

function AuthFrame({ eyebrow, title, description, children, footer }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-36 -top-36 h-[28rem] w-[28rem] rounded-full bg-emerald-500/[0.09] blur-3xl" />
        <div className="absolute -bottom-44 -right-32 h-[30rem] w-[30rem] rounded-full bg-lime-500/[0.08] blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-600/30 to-transparent" />
      </div>
      <section className="relative z-10 w-full max-w-[460px] overflow-hidden rounded-[1.65rem] border border-border bg-card shadow-[0_24px_80px_-38px_rgba(6,46,30,.28)]">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-800 via-emerald-500 to-lime-400" />
        <div className="p-6 sm:p-9">
          <div className="mb-8 flex items-center justify-between gap-4">
            <Link to="/login" className="inline-flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/40">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-2 shadow-sm ring-1 ring-border"><img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" /></span>
              <span className="text-lg font-semibold tracking-tight text-foreground">Aether</span>
            </Link>
            <Link to="/login" className="text-xs font-semibold text-muted-foreground transition hover:text-emerald-700 dark:hover:text-emerald-300">Back to login</Link>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">{eyebrow}</p>
          <h1 className="mt-2.5 text-[1.7rem] font-semibold leading-tight tracking-tight text-foreground sm:text-3xl">{title}</h1>
          <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{description}</p>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-7 border-t border-border pt-5 text-center text-sm leading-6 text-muted-foreground">{footer}</div> : null}
        </div>
      </section>
    </main>
  );
}
function Field({ label, type = "text", placeholder, autoComplete }) {
  return <label className="block space-y-2"><span className="text-sm font-medium text-foreground">{label}</span><input type={type} placeholder={placeholder} autoComplete={autoComplete} className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>;
}
const disabledAction = "cursor-not-allowed opacity-70";

const signupMethods = [
  { id: "email", title: "Continue with Email", detail: "Use your email address and create a password.", icon: "✉", group: "Direct registration" },
  { id: "phone", title: "Continue with Phone", detail: "Register with your mobile number and verify it.", icon: "☎", group: "Direct registration" },
  { id: "google", title: "Google", detail: "Register using your Google account.", icon: "G", group: "Social accounts" },
  { id: "microsoft", title: "Microsoft", detail: "Register using your Microsoft account.", icon: "M", group: "Social accounts" },
  { id: "apple", title: "Apple", detail: "Register using your Apple Account.", icon: "●", group: "Social accounts" },
  { id: "github", title: "GitHub", detail: "Register using your GitHub identity.", icon: "⌘", group: "Social accounts" },
  { id: "facebook", title: "Facebook", detail: "Register using your Facebook account.", icon: "f", group: "Social accounts" },
  { id: "linkedin", title: "LinkedIn", detail: "Register using your LinkedIn account.", icon: "in", group: "Social accounts" },
  { id: "email-otp", title: "Email OTP", detail: "Use a one-time code instead of a password.", icon: "✉", group: "Passwordless registration" },
  { id: "phone-otp", title: "Phone OTP", detail: "Use a one-time code sent to your phone.", icon: "⌁", group: "Passwordless registration" },
  { id: "passkey", title: "Passkey", detail: "Use device biometrics or screen lock.", icon: "◉", group: "Passwordless registration" },
  { id: "security-key", title: "Security Key", detail: "Use a registered hardware security key.", icon: "⚿", group: "Passwordless registration" },
];

export function SignupPage() {
  return <AuthFrame eyebrow="Create your account · Step 1" title="Choose how to sign up" description="Select the registration method you want to use. You can use the same methods available on the Aether sign-in screen." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="space-y-5">
      {["Direct registration", "Social accounts", "Passwordless registration"].map(group => <section key={group}>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{group}</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {signupMethods.filter(method => method.group === group).map(method => <Link key={method.id} to={`/signup/${method.id}`} className="group flex min-h-[72px] items-center gap-3 rounded-xl border border-border bg-background p-3 transition hover:border-emerald-700/50 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/40 dark:hover:bg-emerald-950/20">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground group-hover:bg-emerald-100 group-hover:text-emerald-800 dark:group-hover:bg-emerald-900/40 dark:group-hover:text-emerald-200">{method.icon}</span>
            <span className="min-w-0"><span className="block text-sm font-semibold text-foreground">{method.title}</span><span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">{method.detail}</span></span>
            <span className="ml-auto text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-emerald-700" aria-hidden="true">→</span>
          </Link>)}
        </div>
      </section>)}
      <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-[11px] leading-5 text-muted-foreground">Registration methods are currently UI previews. No social provider is contacted, no OTP is sent, and no passkey or security key is verified.</p>
    </div>
  </AuthFrame>;
}

export function SignupEmailDetailsPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedName = name.trim();
    const normalizedEmail = email.trim();
    if (normalizedName.length < 2) {
      setError("Enter your full name to continue.");
      return;
    }
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    navigate("/signup/email/password", { state: { name: normalizedName, email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Email registration · Step 2" title="Your basic details" description="Enter the name you want to use on Aether and the email address for your account." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Email registration progress">
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 6</span>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-medium text-foreground">Full name</span><input value={name} onChange={event => { setName(event.target.value); setError(""); }} autoComplete="name" required placeholder="Enter your full name" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      <label className="block space-y-2"><span className="text-sm font-medium text-foreground">Email address</span><input type="email" inputMode="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} autoComplete="email" required placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <Link to="/signup" className="flex h-11 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Change registration method</Link>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No email is sent and these details are not submitted to a server.</p>
    </form>
  </AuthFrame>;
}


export function SignupEmailPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const name = location.state?.name || "";
  const email = location.state?.email || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  if (!location.state?.demo || !name || !email) {
    return <AuthFrame eyebrow="Email registration" title="Start with your details" description="Complete the basic details step before creating your password." footer={<Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign up</Link>}>
      <Link to="/signup/email/details" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Enter your details</Link>
    </AuthFrame>;
  }

  function handleContinue(event) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Include at least one letter and one number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    navigate("/verify-email", { state: { name, email, demo: true, passwordConfigured: true } });
  }

  return <AuthFrame eyebrow="Email registration · Step 3" title="Create your password" description="Choose a strong password to protect your Aether account.">
    <div className="mb-6 flex items-center gap-2" aria-label="Email registration progress">
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 6</span>
    </div>
    <div className="mb-4 rounded-xl border border-border bg-muted/20 px-3 py-2.5">
      <p className="text-[11px] text-muted-foreground">Creating account for</p>
      <p className="mt-0.5 break-all text-sm font-semibold text-foreground">{email}</p>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2">
        <span className="text-sm font-medium text-foreground">Password</span>
        <div className="relative">
          <input type={showPassword ? "text" : "password"} value={password} onChange={event => { setPassword(event.target.value); setError(""); }} autoComplete="new-password" required placeholder="At least 8 characters" className="h-12 w-full rounded-xl border border-border bg-background px-4 pr-20 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" />
          <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 my-auto h-8 rounded-md px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40">{showPassword ? "Hide" : "Show"}</button>
        </div>
        <span className="block text-[11px] text-muted-foreground">At least 8 characters, including a letter and a number.</span>
      </label>
      <label className="block space-y-2"><span className="text-sm font-medium text-foreground">Confirm password</span><input type="password" value={confirmPassword} onChange={event => { setConfirmPassword(event.target.value); setError(""); }} autoComplete="new-password" required placeholder="Re-enter your password" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40">Continue to email verification <span className="ml-2" aria-hidden="true">→</span></button>
      <Link to="/signup/email/details" state={{ name, email, demo: true }} className="flex h-11 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Back to basic details</Link>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Your password is validated in this screen but is not saved or sent to a server.</p>
    </form>
  </AuthFrame>;
}


export function SignupEmailPreferencesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const name = location.state?.name || "";
  const email = location.state?.email || "";
  const [interests, setInterests] = useState([]);
  const [purpose, setPurpose] = useState("personal");
  const [error, setError] = useState("");

  if (!location.state?.demo || location.state?.emailStepPreviewComplete !== true || !name || !email) {
    return <AuthFrame eyebrow="Account preferences" title="Complete email verification first" description="Finish the email registration preview before setting up your account preferences." footer={<Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign up</Link>}>
      <Link to="/signup/email/details" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start email registration</Link>
    </AuthFrame>;
  }

  const options = ["Learning and personal growth", "Work and productivity", "Research and knowledge", "Software development", "Creative projects", "Business and entrepreneurship"];

  function toggleInterest(option) {
    setInterests(current => current.includes(option) ? current.filter(item => item !== option) : [...current, option]);
    setError("");
  }

  function handleContinue(event) {
    event.preventDefault();
    if (interests.length === 0) {
      setError("Choose at least one area of interest, or skip this step.");
      return;
    }
    navigate("/signup/email/review", { state: { name, email, demo: true, preferencesStepComplete: true, purpose, interests } });
  }

  function handleSkip() {
    navigate("/signup/email/review", { state: { name, email, demo: true, preferencesStepComplete: true, purpose: "not-selected", interests: [] } });
  }

  return <AuthFrame eyebrow="Email registration · Optional preferences" title="Make Aether yours" description="Choose what you would like Aether to help you with. These preferences are optional and can be changed later.">
    <div className="mb-6 flex items-center gap-2" aria-label="Registration progress">
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">5 / 6</span>
    </div>
    <form className="space-y-5" onSubmit={handleContinue} noValidate>
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-foreground">How will you mainly use Aether?</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            ["personal", "Personal"],
            ["professional", "Professional"],
            ["student", "Student"],
            ["team", "Team"],
          ].map(([value, label]) => <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${purpose === value ? "border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200" : "border-border bg-background text-foreground hover:border-emerald-700/50"}`}>
            <input type="radio" name="purpose" value={value} checked={purpose === value} onChange={() => setPurpose(value)} className="accent-emerald-700" />
            {label}
          </label>)}
        </div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-foreground">What are your interests?</legend>
        <div className="space-y-2">
          {options.map(option => <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm transition ${interests.includes(option) ? "border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/20" : "border-border bg-background hover:border-emerald-700/50"}`}>
            <input type="checkbox" checked={interests.includes(option)} onChange={() => toggleInterest(option)} className="h-4 w-4 accent-emerald-700" />
            <span className="text-foreground">{option}</span>
          </label>)}
        </div>
      </fieldset>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to review <span className="ml-2" aria-hidden="true">→</span></button>
      <button type="button" onClick={handleSkip} className="h-11 w-full rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Skip for now</button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Preferences are kept only in this page flow and are not saved to your account.</p>
    </form>
  </AuthFrame>;
}


export function SignupEmailReviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { name = "", email = "", purpose = "not-selected", interests = [] } = location.state || {};
  const hasValidFlow = location.state?.demo === true && location.state?.preferencesStepComplete === true && Boolean(name) && Boolean(email) && Array.isArray(interests);

  if (!hasValidFlow) {
    return <AuthFrame eyebrow="Account review" title="Registration preview required" description="Complete the email signup steps before reviewing your account details." footer={<Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign up</Link>}>
      <Link to="/signup/email/details" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start email registration</Link>
    </AuthFrame>;
  }

  const purposeLabels = { personal: "Personal", professional: "Professional", student: "Student", team: "Team", "not-selected": "Not selected" };

  function handleContinue() {
    navigate("/signup/email/complete", { state: { name, email, demo: true, reviewStepComplete: true, purpose, interests } });
  }

  return <AuthFrame eyebrow="Email registration · Step 6" title="Review your account" description="Check the details below before continuing. You can go back and make changes.">
    <div className="mb-6 flex items-center gap-2" aria-label="Registration progress">
      {[1, 2, 3, 4, 5, 6].map(step => <span key={step} className={`h-1.5 flex-1 rounded-full ${step <= 6 ? "bg-emerald-600" : "bg-muted"}`} />)}
      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">6 / 6</span>
    </div>
    <div className="space-y-3">
      <section className="rounded-2xl border border-border bg-background p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground">Personal details</h3>
          <Link to="/signup/email/details" state={{ name, email, demo: true }} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Edit</Link>
        </div>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Name</dt><dd className="text-right font-medium text-foreground">{name}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Email</dt><dd className="break-all text-right font-medium text-foreground">{email}</dd></div>
        </dl>
      </section>
      <section className="rounded-2xl border border-border bg-background p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground">Account preferences</h3>
          <Link to="/signup/email/preferences" state={{ name, email, demo: true, emailStepPreviewComplete: true }} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Edit</Link>
        </div>
        <dl className="mt-3 space-y-3 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Primary use</dt><dd className="text-right font-medium text-foreground">{purposeLabels[purpose] || "Not selected"}</dd></div>
          <div><dt className="text-muted-foreground">Interests</dt><dd className="mt-2 flex flex-wrap gap-2">{interests.length ? interests.map(item => <span key={item} className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{item}</span>) : <span className="text-foreground">Not selected</span>}</dd></div>
        </dl>
      </section>
    </div>
    <div className="mt-5 space-y-3">
      <button type="button" onClick={handleContinue} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Continuing does not create an account, verify your email, or save information to a server.</p>
    </div>
  </AuthFrame>;
}


export function SignupEmailCompletionPage() {
  const location = useLocation();
  const name = location.state?.name || "";
  const email = location.state?.email || "";
  const validPreview = location.state?.demo === true && location.state?.reviewStepComplete === true && Boolean(name) && Boolean(email);

  if (!validPreview) {
    return <AuthFrame eyebrow="Email registration" title="Registration preview not found" description="Open the email signup flow and complete the review step first." footer={<Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign up</Link>}>
      <Link to="/signup/email/details" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start email registration</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Email registration · Final step" title="You’re all set to get started" description={`Thanks, ${name}. You have completed the Aether email signup walkthrough.`}>
    <div className="mb-6 flex items-center gap-2" aria-label="Registration progress">
      {[1, 2, 3, 4, 5, 6].map(step => <span key={step} className="h-1.5 flex-1 rounded-full bg-emerald-600" />)}
      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">Complete</span>
    </div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200" aria-hidden="true">✓</div>
      <h3 className="mt-3 text-base font-semibold text-foreground">Signup walkthrough completed</h3>
      <p className="mt-1 break-all text-sm text-muted-foreground">{email}</p>
    </div>
    <div className="mt-5 rounded-xl border border-amber-300/70 bg-amber-50/70 p-4 dark:border-amber-800/50 dark:bg-amber-950/20">
      <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Demo status — no account created</p>
      <p className="mt-1 text-xs leading-5 text-amber-900/80 dark:text-amber-200/80">This is a frontend-only walkthrough. Your email was not verified by a server, no account or session was created, and your details and preferences were not saved.</p>
    </div>
    <div className="mt-5 space-y-3">
      <Link to="/login" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Return to sign in</Link>
      <Link to="/signup" className="flex h-11 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Explore other sign-up methods</Link>
    </div>
  </AuthFrame>;
}


export function SignupGoogleEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid Google account email or leave this field empty.");
      return;
    }
    navigate("/signup/google/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Google registration · Step 1 of 3" title="Create account with Google" description="Choose the Google account you would use to register with Aether." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Google registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-xl font-bold text-[#4285F4] shadow-sm">G</span><div><p className="text-sm font-semibold text-foreground">Google Account</p><p className="mt-0.5 text-xs text-muted-foreground">External identity provider</p></div></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Google account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@gmail.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Aether will not contact Google or access your account.</p>
    </form>
  </AuthFrame>;
}

export function SignupGoogleAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Google registration" title="Start with Google" description="Begin the Google registration preview from its first step." footer={<Link to="/signup/google" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Google registration</Link>}><Link to="/signup/google" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Google registration · Step 2 of 3" title="Review account connection" description="A real Google OAuth flow would show Google's secure account chooser and consent screen. This page is an explanation-only preview." footer={<>Use another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Google registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-lg font-bold text-[#4285F4]">G</span><div><p className="text-sm font-semibold text-foreground">Create your Aether account</p><p className="text-xs text-muted-foreground">Google connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected account (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account selected. A real Google account chooser would appear here.</p>}
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><p className="font-semibold text-foreground">Identity information requested</p><p>• Basic profile identity and display name</p><p>• Email address, subject to configured OAuth scopes</p><p>No Gmail, Drive or other Google data access is requested in this preview.</p></div>
    </div>
    <button type="button" onClick={() => navigate("/signup/google/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Google redirect, consent or token exchange occurs.</p>
  </AuthFrame>;
}

export function SignupGoogleCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Google registration" title="Preview not completed" description="Complete the Google account connection preview first." footer={<Link to="/signup/google" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Google registration</Link>}><Link to="/signup/google" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Google preview</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Google registration · Step 3 of 3" title="Google registration preview completed" description="You have reviewed the Google registration steps. No Google account was connected and no Aether account was created." footer={<>Want another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Google registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-5 text-center dark:border-amber-800/50 dark:bg-amber-950/20"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-[#4285F4] shadow-sm">G</div><h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>{email ? <p className="mt-2 break-all text-sm font-semibold text-foreground">{email}</p> : null}<p className="mt-2 text-xs leading-5 text-muted-foreground">Real registration requires configured Google OAuth, server-side authorization-code exchange, ID-token validation, account creation rules, and secure session issuance. No credentials or tokens were handled in this preview.</p></div>
    <Link to="/signup" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Return to sign-up options</Link>
  </AuthFrame>;
}


export function SignupMicrosoftEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid Microsoft account email or leave this field empty.");
      return;
    }
    navigate("/signup/microsoft/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Microsoft registration · Step 1 of 3" title="Create account with Microsoft" description="Choose the Microsoft account you would use to register with Aether." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Microsoft registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-lg font-bold text-[#2563EB] shadow-sm">▦</span><div><p className="text-sm font-semibold text-foreground">Microsoft Account</p><p className="mt-0.5 text-xs text-muted-foreground">Personal or work identity provider</p></div></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Microsoft account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@outlook.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Aether will not contact Microsoft or access your account.</p>
    </form>
  </AuthFrame>;
}

export function SignupMicrosoftAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Microsoft registration" title="Start with Microsoft" description="Begin the Microsoft registration preview from its first step." footer={<Link to="/signup/microsoft" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Microsoft registration</Link>}><Link to="/signup/microsoft" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Microsoft registration · Step 2 of 3" title="Review account connection" description="A real Microsoft identity flow would show Microsoft's secure sign-in and consent experience. This page is an explanation-only preview." footer={<>Use another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Microsoft registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-lg font-bold text-[#2563EB]">▦</span><div><p className="text-sm font-semibold text-foreground">Create your Aether account</p><p className="text-xs text-muted-foreground">Microsoft connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected account (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account selected. A real Microsoft sign-in screen would appear here.</p>}
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><p className="font-semibold text-foreground">Identity information requested</p><p>• Basic profile identity and display name</p><p>• Email address, when provided by the identity provider</p><p>• Organization/tenant context only when required by configured account policy</p><p>No Outlook, OneDrive or other Microsoft data access is requested in this preview.</p></div>
    </div>
    <button type="button" onClick={() => navigate("/signup/microsoft/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Microsoft redirect, consent or token exchange occurs.</p>
  </AuthFrame>;
}

export function SignupMicrosoftCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Microsoft registration" title="Preview not completed" description="Complete the Microsoft account connection preview first." footer={<Link to="/signup/microsoft" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Microsoft registration</Link>}><Link to="/signup/microsoft" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Microsoft preview</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Microsoft registration · Step 3 of 3" title="Microsoft registration preview completed" description="You have reviewed the Microsoft registration steps. No Microsoft account was connected and no Aether account was created." footer={<>Want another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Microsoft registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-5 text-center dark:border-amber-800/50 dark:bg-amber-950/20"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl font-bold text-[#2563EB] shadow-sm">▦</div><h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>{email ? <p className="mt-2 break-all text-sm font-semibold text-foreground">{email}</p> : null}<p className="mt-2 text-xs leading-5 text-muted-foreground">Real registration requires configured Microsoft identity platform OAuth, server-side authorization-code exchange, ID-token validation, tenant/account policy checks, and secure session issuance. No credentials or tokens were handled in this preview.</p></div>
    <Link to="/signup" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Return to sign-up options</Link>
  </AuthFrame>;
}


export function SignupAppleEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid Apple Account email or leave this field empty.");
      return;
    }
    navigate("/signup/apple/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Apple registration · Step 1 of 3" title="Create account with Apple" description="Review how Sign in with Apple could be used to create your Aether account." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Apple registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-2xl font-semibold text-foreground shadow-sm">●</span><div><p className="text-sm font-semibold text-foreground">Apple Account</p><p className="mt-0.5 text-xs text-muted-foreground">Sign in with Apple identity preview</p></div></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Apple Account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No Apple sign-in window will open and no account data is accessed.</p>
    </form>
  </AuthFrame>;
}

export function SignupAppleAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Apple registration" title="Start with Apple" description="Begin the Apple registration preview from its first step." footer={<Link to="/signup/apple" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Apple registration</Link>}><Link to="/signup/apple" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Apple registration · Step 2 of 3" title="Review Apple account sharing" description="A real Sign in with Apple flow would open Apple's secure authorization experience. This screen explains the choices without contacting Apple." footer={<>Choose another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Apple registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-xl font-semibold text-foreground">●</span><div><p className="text-sm font-semibold text-foreground">Continue with Apple</p><p className="text-xs text-muted-foreground">Identity and email sharing preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Email entered (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : null}
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><p className="font-semibold text-foreground">Choices in a real Apple authorization screen</p><p>• Share your Apple Account email address.</p><p>• Hide your email using Apple's private relay address, where available.</p><p>• Share basic identity details that Apple makes available during authorization.</p><p>Aether would receive only the identity claims permitted by the configured Sign in with Apple flow. No iCloud, photos, contacts or other Apple data access is requested here.</p></div>
    </div>
    <button type="button" onClick={() => navigate("/signup/apple/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Apple redirect, consent or token exchange occurs.</p>
  </AuthFrame>;
}

export function SignupAppleCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Apple registration" title="Preview not completed" description="Complete the Apple account connection preview first." footer={<Link to="/signup/apple" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Apple registration</Link>}><Link to="/signup/apple" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Apple preview</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Apple registration · Step 3 of 3" title="Apple registration preview completed" description="You have reviewed the Apple registration steps. No Apple Account was connected and no Aether account was created." footer={<>Want another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Apple registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-5 text-center dark:border-amber-800/50 dark:bg-amber-950/20"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl font-semibold text-foreground shadow-sm">●</div><h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>{email ? <p className="mt-2 break-all text-sm font-semibold text-foreground">{email}</p> : null}<p className="mt-2 text-xs leading-5 text-muted-foreground">Real registration requires Apple Developer configuration, a Services ID, verified redirect domains, secure authorization-code and identity-token validation, nonce/state checks, and secure session issuance. No credentials or tokens were handled in this preview.</p></div>
    <Link to="/signup" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Return to sign-up options</Link>
  </AuthFrame>;
}


export function SignupGitHubEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [username, setUsername] = useState(location.state?.username || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedUsername = username.trim();
    if (normalizedUsername && !/^[a-zA-Z0-9-]{1,39}$/.test(normalizedUsername)) {
      setError("Enter a valid GitHub username (letters, numbers and hyphens; up to 39 characters).");
      return;
    }
    navigate("/signup/github/authorize", { state: { username: normalizedUsername, demo: true } });
  }

  return <AuthFrame eyebrow="GitHub registration · Step 1 of 3" title="Create account with GitHub" description="Choose the GitHub identity you would use to register with Aether." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="GitHub registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-xl font-bold text-foreground shadow-sm">⌘</span><div><p className="text-sm font-semibold text-foreground">GitHub Account</p><p className="mt-0.5 text-xs text-muted-foreground">Developer identity provider</p></div></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">GitHub username <span className="font-normal text-muted-foreground">(optional)</span></span><input type="text" autoComplete="username" value={username} onChange={event => { setUsername(event.target.value); setError(""); }} placeholder="your-github-username" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No GitHub sign-in window will open and no repositories are accessed.</p>
    </form>
  </AuthFrame>;
}

export function SignupGitHubAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const username = location.state?.username || "";
  if (!location.state?.demo) {
    return <AuthFrame eyebrow="GitHub registration" title="Start with GitHub" description="Begin the GitHub registration preview from its first step." footer={<Link to="/signup/github" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to GitHub registration</Link>}><Link to="/signup/github" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="GitHub registration · Step 2 of 3" title="Review GitHub authorization" description="A real GitHub OAuth flow would redirect to GitHub to authenticate and show the requested permissions. This is an explanation-only preview." footer={<>Choose another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="GitHub registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-lg font-bold text-foreground">⌘</span><div><p className="text-sm font-semibold text-foreground">Authorize Aether</p><p className="text-xs text-muted-foreground">GitHub connection preview</p></div></div>
      {username ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected GitHub username</p><p className="mt-1 text-sm font-semibold text-foreground">@{username}</p></div> : null}
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><p className="font-semibold text-foreground">Minimum identity access for a real registration</p><p>• Read the basic public profile needed to identify the account.</p><p>• Read the verified email address only if required and authorized.</p><p>Repository, organization, workflow, package and private-code access are not required for basic account registration.</p><p>Any additional permission must be explicitly justified and shown in the real GitHub consent screen.</p></div>
    </div>
    <button type="button" onClick={() => navigate("/signup/github/complete", { state: { username, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No GitHub redirect, consent or token exchange occurs.</p>
  </AuthFrame>;
}

export function SignupGitHubCompletePreviewPage() {
  const location = useLocation();
  const username = location.state?.username || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="GitHub registration" title="Preview not completed" description="Complete the GitHub authorization preview first." footer={<Link to="/signup/github" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start GitHub registration</Link>}><Link to="/signup/github" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start GitHub preview</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="GitHub registration · Step 3 of 3" title="GitHub registration preview completed" description="You have reviewed the GitHub registration steps. No GitHub account was connected and no Aether account was created." footer={<>Want another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="GitHub registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-5 text-center dark:border-amber-800/50 dark:bg-amber-950/20"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl font-bold text-foreground shadow-sm">⌘</div><h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>{username ? <p className="mt-2 text-sm font-semibold text-foreground">@{username}</p> : null}<p className="mt-2 text-xs leading-5 text-muted-foreground">Real registration requires a registered GitHub OAuth App, secure callback handling, state validation, authorization-code exchange, minimal scope selection, and secure session issuance. No credentials or tokens were handled in this preview.</p></div>
    <Link to="/signup" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Return to sign-up options</Link>
  </AuthFrame>;
}


export function SignupFacebookEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid email address, or leave it blank to continue.");
      return;
    }
    navigate("/signup/facebook/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Facebook registration · Step 1 of 3" title="Create account with Facebook" description="Choose the Facebook identity you would use to register with Aether." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Facebook registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-xl font-bold text-[#1877f2] shadow-sm">f</span><div><p className="text-sm font-semibold text-foreground">Facebook Account</p><p className="mt-0.5 text-xs text-muted-foreground">Social identity provider</p></div></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Facebook email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No Facebook sign-in window opens and no profile information is retrieved.</p>
    </form>
  </AuthFrame>;
}

export function SignupFacebookAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Facebook registration" title="Start with Facebook" description="Begin the Facebook registration preview from its first step." footer={<Link to="/signup/facebook" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Facebook registration</Link>}><Link to="/signup/facebook" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Facebook registration · Step 2 of 3" title="Review Facebook authorization" description="A real Facebook Login flow would redirect to Facebook to authenticate and display the requested permissions. This is an explanation-only preview." footer={<>Choose another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Facebook registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-lg font-bold text-[#1877f2]">f</span><div><p className="text-sm font-semibold text-foreground">Authorize Aether</p><p className="text-xs text-muted-foreground">Facebook connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected Facebook email</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : null}
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><p className="font-semibold text-foreground">Minimum identity access for a real registration</p><p>• Access the public profile fields required to identify the account.</p><p>• Access the email address only when available and explicitly authorized.</p><p>Friends, posts, photos, pages, groups, advertising and publishing permissions are not required for basic registration.</p><p>Any additional permission must be separately justified and clearly shown on Facebook's real consent screen.</p></div>
    </div>
    <button type="button" onClick={() => navigate("/signup/facebook/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Facebook redirect, consent, profile retrieval or token exchange occurs.</p>
  </AuthFrame>;
}

export function SignupFacebookCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Facebook registration" title="Preview not completed" description="Complete the Facebook authorization preview first." footer={<Link to="/signup/facebook" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Facebook registration</Link>}><Link to="/signup/facebook" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Facebook preview</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="Facebook registration · Step 3 of 3" title="Facebook registration preview completed" description="You have reviewed the Facebook registration steps. No Facebook account was connected and no Aether account was created." footer={<>Want another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Facebook registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-5 text-center dark:border-amber-800/50 dark:bg-amber-950/20"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl font-bold text-[#1877f2] shadow-sm">f</div><h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>{email ? <p className="mt-2 break-all text-sm font-semibold text-foreground">{email}</p> : null}<p className="mt-2 text-xs leading-5 text-muted-foreground">Real registration requires a configured Facebook Login app, secure redirect URI, state validation, authorization-code handling, minimal permissions and secure session issuance. No credentials or tokens were handled in this preview.</p></div>
    <Link to="/signup" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Return to sign-up options</Link>
  </AuthFrame>;
}


export function SignupLinkedInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid email address, or leave it blank to continue.");
      return;
    }
    navigate("/signup/linkedin/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="LinkedIn registration · Step 1 of 3" title="Create account with LinkedIn" description="Choose the LinkedIn identity you would use to register with Aether." footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="LinkedIn registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-lg font-bold text-[#0a66c2] shadow-sm">in</span><div><p className="text-sm font-semibold text-foreground">LinkedIn Account</p><p className="mt-0.5 text-xs text-muted-foreground">Professional identity provider</p></div></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">LinkedIn email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No LinkedIn sign-in window opens and no profile information is retrieved.</p>
    </form>
  </AuthFrame>;
}

export function SignupLinkedInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  if (!location.state?.demo) {
    return <AuthFrame eyebrow="LinkedIn registration" title="Start with LinkedIn" description="Begin the LinkedIn registration preview from its first step." footer={<Link to="/signup/linkedin" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to LinkedIn registration</Link>}><Link to="/signup/linkedin" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="LinkedIn registration · Step 2 of 3" title="Review LinkedIn authorization" description="A real LinkedIn OpenID Connect flow would redirect to LinkedIn to authenticate and display the requested profile permissions. This is an explanation-only preview." footer={<>Choose another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="LinkedIn registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-lg font-bold text-[#0a66c2]">in</span><div><p className="text-sm font-semibold text-foreground">Authorize Aether</p><p className="text-xs text-muted-foreground">LinkedIn connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected LinkedIn email</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : null}
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><p className="font-semibold text-foreground">Minimum identity access for a real registration</p><p>• Verify the member's identity using the supported OpenID Connect identity claims.</p><p>• Request basic name and email claims only when needed and authorized.</p><p>Connections, messages, posts, profile editing, company pages, advertising and recruiting data are not required for basic account registration.</p><p>Any additional permission must be separately justified and explicitly shown in LinkedIn's real consent screen.</p></div>
    </div>
    <button type="button" onClick={() => navigate("/signup/linkedin/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No LinkedIn redirect, consent, identity verification or token exchange occurs.</p>
  </AuthFrame>;
}

export function SignupLinkedInCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="LinkedIn registration" title="Preview not completed" description="Complete the LinkedIn authorization preview first." footer={<Link to="/signup/linkedin" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start LinkedIn registration</Link>}><Link to="/signup/linkedin" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start LinkedIn preview</Link></AuthFrame>;
  }
  return <AuthFrame eyebrow="LinkedIn registration · Step 3 of 3" title="LinkedIn registration preview completed" description="You have reviewed the LinkedIn registration steps. No LinkedIn account was connected and no Aether account was created." footer={<>Want another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-up options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="LinkedIn registration progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-5 text-center dark:border-amber-800/50 dark:bg-amber-950/20"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-lg font-bold text-[#0a66c2] shadow-sm">in</div><h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>{email ? <p className="mt-2 break-all text-sm font-semibold text-foreground">{email}</p> : null}<p className="mt-2 text-xs leading-5 text-muted-foreground">Real registration requires an approved LinkedIn app, configured redirect URI, state and nonce validation, secure authorization-code exchange, approved OpenID Connect scopes and secure session issuance. No credentials or tokens were handled in this preview.</p></div>
    <Link to="/signup" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Return to sign-up options</Link>
  </AuthFrame>;
}

export function SignupMethodPage() {
  const { method } = useParams();
  const selected = signupMethods.find(item => item.id === method);
  if (!selected) return <AuthFrame eyebrow="Create your account" title="Method not found" description="Choose a supported registration method to continue." footer={<Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View registration methods</Link>}><Link to="/signup" className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose a method</Link></AuthFrame>;
  return <AuthFrame eyebrow={`Create your account · ${selected.title}`} title={selected.title} description={selected.detail} footer={<>Want to use another method? <Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View all sign-up options</Link></>}>
    <div className="rounded-2xl border border-border bg-muted/20 p-5">
      <div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-card text-xl font-semibold text-foreground shadow-sm">{selected.icon}</span><div><p className="text-sm font-semibold text-foreground">{selected.title}</p><p className="text-xs text-muted-foreground">Registration method selected</p></div></div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">{method === "email" ? "Next, add your name and email address. Password creation and email verification will be separate steps." : "This registration path will be built as a sequence of small, separate screens."}</p>
    </div>
    {method === "email" ? <Link to="/signup/email/details" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with Email <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    {method === "google" ? <Link to="/signup/google" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with Google <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    {method === "microsoft" ? <Link to="/signup/microsoft" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with Microsoft <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    {method === "apple" ? <Link to="/signup/apple" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with Apple <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    {method === "github" ? <Link to="/signup/github" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with GitHub <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    {method === "facebook" ? <Link to="/signup/facebook" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with Facebook <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    {method === "linkedin" ? <Link to="/signup/linkedin" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue with LinkedIn <span className="ml-2" aria-hidden="true">→</span></Link> : null}
    <Link to="/signup" className="mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Choose a different method</Link>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No account is created and no external authentication service is contacted.</p>
  </AuthFrame>;
}
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleRecoveryStart(event) {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter a valid email address to continue.");
      return;
    }
    navigate("/forgot-password/check-email", { state: { email: value, demo: true, recoveryStepComplete: true } });
  }

  return <AuthFrame eyebrow="Account recovery · Step 1 of 2" title="Find your account" description="Enter the email address associated with your Aether account. We’ll show the next recovery step." footer={<>Remember your password? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign in</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Recovery progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 2</span></div>
    <form className="space-y-4" onSubmit={handleRecoveryStart} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Email address</span><input type="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" autoComplete="email" required className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI demo only. No recovery email is sent.</p>
    </form>
  </AuthFrame>;
}

export function PasswordRecoverySentPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || !email || location.state?.recoveryStepComplete !== true) {
    return <AuthFrame eyebrow="Account recovery" title="Start password recovery" description="Enter your account email to begin the recovery preview." footer={<Link to="/forgot-password" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to recovery</Link>}>
      <Link to="/forgot-password" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Enter recovery email</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Account recovery · Step 2 of 2" title="Check your email" description="This is the next step in the recovery journey. Actual email delivery will be connected during the authentication integration phase." footer={<>Need to use a different email? <Link to="/forgot-password" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Go back</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Recovery progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 2</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-emerald-700 shadow-sm dark:bg-emerald-900/40 dark:text-emerald-200">✉</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Recovery instructions preview</h2>
      <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email || "No email provided"}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">In the connected flow, a secure reset link will be sent to this address. For now, nothing has been sent.</p>
    </div>
    <div className="mt-5 space-y-3">
      <Link to="/reset-password" state={{ email, demo: true, recoveryInstructionsPreviewComplete: true }} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Preview next: create new password <span className="ml-2" aria-hidden="true">→</span></Link>
      <Link to="/login" className="flex h-11 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to sign in</Link>
    </div>
  </AuthFrame>;
}
export function ResetPasswordPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || !email || location.state?.recoveryInstructionsPreviewComplete !== true) {
    return <AuthFrame eyebrow="Account recovery" title="Start password recovery" description="Complete the email recovery preview before opening the password reset step." footer={<Link to="/forgot-password" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to password recovery</Link>}>
      <Link to="/forgot-password" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Enter recovery email</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Secure your account" title="Create a new password" description="Choose a strong password and confirm it. Reset-token validation and saving will be connected later." footer={<>Return to <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">sign in</Link></>}>
    <form className="space-y-4" onSubmit={event => event.preventDefault()}><Field label="New password" type="password" placeholder="Enter new password" autoComplete="new-password" /><Field label="Confirm new password" type="password" placeholder="Confirm new password" autoComplete="new-password" /><button type="button" title="Password reset will be enabled later" className={`h-12 w-full rounded-xl bg-[#08734b] text-sm font-semibold text-white ${disabledAction}`}>Save new password — coming soon</button></form>
  </AuthFrame>;
}
export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  const name = location.state?.name || "";
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resendPreview, setResendPreview] = useState(false);
  const [previewComplete, setPreviewComplete] = useState(false);

  if (!location.state?.demo || !email || location.state?.passwordConfigured !== true) {
    return <AuthFrame eyebrow="Email verification" title="Complete the earlier steps" description="Enter your details and create a password before opening email verification." footer={<Link to="/signup" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign up</Link>}>
      <Link to="/signup/email/details" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue account setup</Link>
    </AuthFrame>;
  }

  function handlePreview(event) {
    event.preventDefault();
    if (!/^\\d{6}$/.test(code)) {
      setError("Enter a six-digit code to continue.");
      return;
    }
    setError("");
    setPreviewComplete(true);
  }

  return <AuthFrame eyebrow="Email registration · Step 4" title={previewComplete ? "Verification step complete" : "Verify your email"} description={previewComplete ? "You have reached the end of the email registration preview." : "Enter the six-digit code that will be sent to your email when authentication is connected."} footer={<>Need to use another email? <Link to="/signup/email/details" state={{ name, email, demo: true }} className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to details</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Email registration progress">
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-emerald-600" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="h-1.5 flex-1 rounded-full bg-muted" />
      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">4 / 6</span>
    </div>
    {previewComplete ? <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">✓</div>
        <h2 className="mt-4 text-sm font-semibold text-foreground">Email step preview completed</h2>
        <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">This is only a local UI demonstration. The code was not checked by a server and your account has not been created.</p>
      </div>
      <Link to="/signup/email/preferences" state={{ name, email, demo: true, emailStepPreviewComplete: true }} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white transition hover:bg-[#075f3f]">Continue to account preferences <span className="ml-2" aria-hidden="true">→</span></Link>
    </div> : <div className="space-y-5">
      <div className="rounded-xl border border-border bg-background p-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-xl text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">✉</div>
        <p className="mt-3 text-sm font-semibold text-foreground">Code destination</p>
        <p className="mt-1 break-all text-xs font-semibold text-emerald-800 dark:text-emerald-200">{email}</p>
        <p className="mt-2 text-xs text-muted-foreground">Enter the six-digit code from your inbox.</p>
      </div>
      <form className="space-y-4" onSubmit={handlePreview} noValidate>
        <label className="block space-y-2">
          <span className="text-sm font-medium text-foreground">Email verification code</span>
          <input type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={event => { setCode(event.target.value.replace(/\\D/g, "").slice(0, 6)); setError(""); }} maxLength={6} placeholder="Enter 6-digit code" className="h-14 w-full rounded-xl border border-border bg-background px-4 text-center text-xl font-semibold tracking-[0.45em] text-foreground outline-none transition placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" />
        </label>
        {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
        <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f] focus:outline-none focus:ring-2 focus:ring-emerald-600/40">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      </form>
      <div className="flex flex-col items-center gap-2 text-center">
        <button type="button" onClick={() => setResendPreview(true)} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Resend code</button>
        {resendPreview ? <p role="status" className="text-[11px] text-muted-foreground">Resend preview selected. No email has been sent.</p> : null}
      </div>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. No OTP is sent, delivered, or verified by a server.</p>
    </div>}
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
  const isPasskey = method === "passkey";
  const isSecurityKey = method === "security-key";
  const isOtp = method === "email-otp" || method === "phone-otp";
  return <AuthFrame eyebrow={detail.label} title={detail.title} description={detail.description} footer={<>Want to use another method? <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View all sign-in options</Link></>}>
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-800/15 bg-emerald-50/65 p-4 dark:border-emerald-400/15 dark:bg-emerald-950/20">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-800/10 bg-white text-lg font-bold text-emerald-800 shadow-sm dark:border-emerald-300/10 dark:bg-emerald-900/40 dark:text-emerald-100">{detail.icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{detail.label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{isOtp ? "One-time verification" : isPasskey || isSecurityKey ? "Device-based authentication" : "External account provider"}</p>
        </div>
        <span className="shrink-0 rounded-full border border-amber-500/20 bg-amber-50 px-2.5 py-1 text-[9px] font-semibold text-amber-700 dark:border-amber-400/20 dark:bg-amber-950/40 dark:text-amber-300">Not connected</span>
      </div>
      {!isPasskey && !isSecurityKey ? (
        <label className="block space-y-2">
          <span className="text-sm font-semibold text-foreground">{detail.field}</span>
          <input type={method === "phone-otp" ? "tel" : "text"} placeholder={detail.placeholder} autoComplete="username" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" />
        </label>
      ) : null}
      {isPasskey ? (
        <div className="rounded-2xl border border-dashed border-emerald-700/30 bg-muted/30 p-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-700/15 bg-card text-2xl text-emerald-700 shadow-sm dark:text-emerald-300">◉</div>
          <p className="mt-4 text-sm font-semibold text-foreground">Use your device to verify it’s you</p>
          <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-muted-foreground">Your device may use Face ID, fingerprint, screen lock or a PIN when passkey support is connected.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2"><span className="rounded-full bg-card px-2.5 py-1 text-[10px] text-muted-foreground ring-1 ring-border">Biometrics</span><span className="rounded-full bg-card px-2.5 py-1 text-[10px] text-muted-foreground ring-1 ring-border">Screen lock</span><span className="rounded-full bg-card px-2.5 py-1 text-[10px] text-muted-foreground ring-1 ring-border">PIN</span></div>
        </div>
      ) : isSecurityKey ? (
        <div className="rounded-2xl border border-dashed border-emerald-700/30 bg-muted/30 p-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-700/15 bg-card text-2xl text-emerald-700 shadow-sm dark:text-emerald-300">⚿</div>
          <p className="mt-4 text-sm font-semibold text-foreground">Connect your security key</p>
          <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-muted-foreground">A registered USB, NFC or Bluetooth security key can be used after device registration is enabled.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-muted/30 px-3.5 py-3 text-xs leading-5 text-muted-foreground">
          {isOtp ? "After setup, Aether will send a one-time code and ask you to verify it before signing in." : "You’ll be redirected to the provider to approve access. Aether will receive the verified sign-in response after setup."}
        </div>
      )}
      <button type="button" disabled title="This sign-in method will be enabled in the authentication functionality phase" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm opacity-65"> {detail.action} <span className="ml-2 text-xs font-medium text-white/75">· Coming soon</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">Preview only. No credentials are submitted or stored on this page.</p>
    </div>
  </AuthFrame>;
}


export function PhoneOtpEntryPage() {
  const navigate = useNavigate();
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      setError("Enter a valid mobile number (7–15 digits).");
      return;
    }
    navigate("/sign-in/phone-otp/verify", {
      state: { phone: `${countryCode} ${digits}`, demo: true },
    });
  }

  return <AuthFrame eyebrow="Phone verification · Step 1 of 3" title="Enter your mobile number" description="Choose your country code and enter the phone number you want to use for sign-in." footer={<>Prefer another option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose a different method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Phone sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <div className="space-y-2">
        <label htmlFor="phone-country-code" className="block text-sm font-semibold text-foreground">Country code</label>
        <select id="phone-country-code" value={countryCode} onChange={event => { setCountryCode(event.target.value); setError(""); }} className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10">
          <option value="+91">India (+91)</option>
          <option value="+1">United States / Canada (+1)</option>
          <option value="+44">United Kingdom (+44)</option>
          <option value="+971">United Arab Emirates (+971)</option>
          <option value="+61">Australia (+61)</option>
        </select>
      </div>
      <label className="block space-y-2">
        <span className="text-sm font-semibold text-foreground">Mobile number</span>
        <input type="tel" inputMode="tel" autoComplete="tel-national" value={phone} onChange={event => { setPhone(event.target.value); setError(""); }} placeholder="98765 43210" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" />
      </label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI demo only. No SMS will be sent at this stage.</p>
    </form>
  </AuthFrame>;
}

export function PhoneOtpVerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const phone = location.state?.phone || "";
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resendMessage, setResendMessage] = useState("");

  function handleVerify(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter all 6 digits of the verification code.");
      return;
    }
    navigate("/sign-in/phone-otp/complete", { state: { phone, demo: true, verificationStepComplete: true } });
  }

  if (!location.state?.demo || !phone) {
    return <AuthFrame eyebrow="Phone verification" title="Start with your mobile number" description="Enter your mobile number to begin the phone sign-in flow." footer={<Link to="/sign-in/phone-otp" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Enter mobile number</Link>}>
      <Link to="/sign-in/phone-otp" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Phone verification · Step 2 of 3" title="Enter verification code" description="Enter the six-digit code for the mobile number shown below. This is a demonstration; no SMS has been sent." footer={<>Wrong number? <Link to="/sign-in/phone-otp" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Change mobile number</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Phone sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-xl border border-border bg-muted/30 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Verification number</p><p className="mt-1 text-sm font-semibold text-foreground">{phone}</p></div>
    <form className="mt-5 space-y-4" onSubmit={handleVerify} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">6-digit code</span>
        <span className="relative block rounded-xl focus-within:ring-4 focus-within:ring-emerald-700/10">
          <span className="grid grid-cols-6 gap-2" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span key={index} className={`flex h-14 items-center justify-center rounded-xl border text-xl font-semibold text-foreground ${code[index] ? "border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20" : "border-border bg-background"}`}>{code[index] || ""}</span>)}</span>
          <input aria-label="6-digit verification code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={event => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} className="absolute inset-0 h-full w-full cursor-text opacity-[0.02]" />
        </span>
      </label>
      <p className="text-[11px] text-muted-foreground">You can type the code or paste all six digits into the boxes.</p>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Verify code <span className="ml-2" aria-hidden="true">→</span></button>
    </form>
    <div className="mt-4 text-center"><button type="button" onClick={() => setResendMessage("Resend preview only. No SMS was sent and no new code was generated.")} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Resend code</button>{resendMessage ? <p role="status" className="mt-2 text-[11px] text-muted-foreground">{resendMessage}</p> : null}</div>
    <p className="mt-4 text-center text-[11px] leading-5 text-muted-foreground">Demo mode: any six digits will pass this UI-only step. No account will be authenticated.</p>
  </AuthFrame>;
}

export function PhoneOtpCompletePreviewPage() {
  const location = useLocation();
  const phone = location.state?.phone || "";
  if (!location.state?.demo || !phone || location.state?.verificationStepComplete !== true) {
    return <AuthFrame eyebrow="Phone verification" title="Verification not started" description="Complete the mobile number and code preview steps first." footer={<Link to="/sign-in/phone-otp" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start phone sign-in</Link>}>
      <Link to="/sign-in/phone-otp" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Enter mobile number</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Phone verification · Step 3 of 3" title="Verification step completed" description="The six-digit code was accepted by this UI demonstration. Your account has not been signed in." footer={<>Ready to choose another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Phone sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-emerald-700 shadow-sm dark:bg-emerald-900/40 dark:text-emerald-200">✓</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Demo verification complete</h2>
      <p className="mt-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">{phone}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires server-generated cryptographically random OTPs, short expiry, single-use server-side verification, attempt and resend rate limits, SMS abuse/cost controls, generic responses that avoid account enumeration, and secure session creation only after successful validation. Never log or expose OTP values.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}


export function EmailOtpEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    navigate("/sign-in/email-otp/verify", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Email verification · Step 1 of 3" title="Enter your email address" description="We’ll use this address for the one-time sign-in code. This is a UI demonstration; no email will be sent." footer={<>Prefer another option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose a different method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Email sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Email address</span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">Demo only. No email or verification code will be sent.</p>
    </form>
  </AuthFrame>;
}

export function EmailOtpVerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resendMessage, setResendMessage] = useState("");

  function handleVerify(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter all 6 digits of the verification code.");
      return;
    }
    navigate("/sign-in/email-otp/complete", { state: { email, demo: true, verificationStepComplete: true } });
  }

  if (!location.state?.demo || !email) {
    return <AuthFrame eyebrow="Email verification" title="Start with your email" description="Enter your email address to begin the email sign-in flow." footer={<Link to="/sign-in/email-otp" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Enter email address</Link>}>
      <Link to="/sign-in/email-otp" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Email verification · Step 2 of 3" title="Enter verification code" description="Enter the six-digit code for the email address shown below. This is a demonstration; no email has been sent." footer={<>Wrong email? <Link to="/sign-in/email-otp" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Change email address</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Email sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-xl border border-border bg-muted/30 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Verification email</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div>
    <form className="mt-5 space-y-4" onSubmit={handleVerify} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">6-digit code</span><span className="sr-only">Enter the six-digit code. You can type or paste all digits.</span>
        <span className="relative block rounded-xl focus-within:ring-4 focus-within:ring-emerald-700/10">
          <span className="grid grid-cols-6 gap-2" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span key={index} className={`flex h-14 items-center justify-center rounded-xl border text-xl font-semibold text-foreground ${code[index] ? "border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20" : "border-border bg-background"}`}>{code[index] || ""}</span>)}</span>
          <input aria-label="6-digit verification code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={event => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} className="absolute inset-0 h-full w-full cursor-text opacity-[0.02]" />
        </span>
      </label>
      <p className="text-[11px] text-muted-foreground">You can type the code or paste all six digits into the boxes.</p>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Verify code <span className="ml-2" aria-hidden="true">→</span></button>
    </form>
    <div className="mt-4 text-center"><button type="button" onClick={() => setResendMessage("Resend preview only. No email was sent and no new code was generated.")} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Resend code</button>{resendMessage ? <p role="status" className="mt-2 text-[11px] text-muted-foreground">{resendMessage}</p> : null}</div>
    <p className="mt-4 text-center text-[11px] leading-5 text-muted-foreground">Demo mode: any six digits will pass this UI-only step. No account will be authenticated.</p>
  </AuthFrame>;
}

export function EmailOtpCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";

  if (!location.state?.demo || !email || location.state?.verificationStepComplete !== true) {
    return <AuthFrame eyebrow="Email verification" title="Verification not started" description="Complete the email address and code preview steps first." footer={<Link to="/sign-in/email-otp" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start email sign-in</Link>}>
      <Link to="/sign-in/email-otp" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Enter email address</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Email verification · Step 3 of 3" title="Verification step completed" description="The six-digit code was accepted by this UI demonstration. Your account has not been signed in." footer={<>Ready to choose another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Email sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-emerald-700 shadow-sm dark:bg-emerald-900/40 dark:text-emerald-200">✓</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Demo verification complete</h2>
      <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires server-generated cryptographically random OTPs, secure OTP storage (hashed where appropriate), short expiry, single-use verification, attempt and resend rate limits, abuse protection, generic responses that avoid account enumeration, and secure session creation only after successful server-side validation. Never log or expose OTP values.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}


export function PasskeyEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid email address or leave this field empty.");
      return;
    }
    navigate("/sign-in/passkey/verify", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Passkey sign-in · Step 1 of 3" title="Get ready to use your passkey" description="A passkey lets you sign in with a device screen lock, fingerprint or face recognition. Enter your account email if you want to identify the account first." footer={<>Use another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose sign-in method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Passkey sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 grid grid-cols-3 gap-2">
      {["Fingerprint","Face recognition","Device PIN"].map((item,index) => <div key={item} className="rounded-xl border border-border bg-muted/30 px-2 py-3 text-center"><span className="text-xl text-emerald-700 dark:text-emerald-300">{["◉","◎","▣"][index]}</span><p className="mt-1 text-[10px] font-medium text-muted-foreground">{item}</p></div>)}
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">Preview only. This step does not access your device or create a passkey.</p>
    </form>
  </AuthFrame>;
}

export function PasskeyVerificationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Passkey sign-in" title="Start with your account" description="Enter the passkey sign-in flow first." footer={<Link to="/sign-in/passkey" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to passkey setup</Link>}>
      <Link to="/sign-in/passkey" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Passkey sign-in · Step 2 of 3" title="Verify with your device" description="A real passkey flow asks your browser to open a secure device prompt. Review what would happen in the connected flow." footer={<>Need a different option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose another method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Passkey sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    {email ? <div className="mb-4 rounded-xl border border-border bg-muted/30 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Account</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : null}
    <div className="space-y-3">
      <div className="rounded-2xl border border-dashed border-emerald-700/30 bg-muted/30 p-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-700/15 bg-card text-3xl text-emerald-700 shadow-sm dark:text-emerald-300">◉</div>
        <p className="mt-4 text-sm font-semibold text-foreground">Your device is ready to verify</p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">In a real flow, choose an available passkey and approve using your device's fingerprint, face recognition or screen lock.</p>
      </div>
      <div className="rounded-xl border border-border p-4">
        <p className="text-xs font-semibold text-foreground">What happens during secure verification?</p>
        <ol className="mt-3 space-y-2 text-xs leading-5 text-muted-foreground">
          <li className="flex gap-2"><span className="font-semibold text-emerald-700">1.</span> The server issues a one-time challenge.</li>
          <li className="flex gap-2"><span className="font-semibold text-emerald-700">2.</span> Your device signs the challenge after local user verification.</li>
          <li className="flex gap-2"><span className="font-semibold text-emerald-700">3.</span> The server validates the response before creating a session.</li>
        </ol>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/passkey/complete", { state: { email, demo: true, verificationStepComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-4 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No WebAuthn request, biometric check, challenge validation or session creation occurs.</p>
  </AuthFrame>;
}

export function PasskeyCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.verificationStepComplete !== true) {
    return <AuthFrame eyebrow="Passkey sign-in" title="Preview not started" description="Complete the account and device preview steps first." footer={<Link to="/sign-in/passkey" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start passkey sign-in</Link>}>
      <Link to="/sign-in/passkey" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start passkey preview</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Passkey sign-in · Step 3 of 3" title="Passkey flow preview completed" description="You have reviewed the device verification step. No passkey authentication has taken place and you are not signed in." footer={<>Want to use another sign-in method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Passkey sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-emerald-700 shadow-sm dark:bg-emerald-900/40 dark:text-emerald-200">✓</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {email ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires WebAuthn authentication with a fresh, unpredictable, single-use server challenge; exact origin and RP ID validation; assertion type and authenticator flag checks (user presence and required user verification); credential lookup; signature verification with the registered public key; and sign-counter handling where supported. The server must reject expired or replayed challenges and create an Aether session only after every check succeeds. Passkey private keys remain on the user's authenticator and are never sent to Aether.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}


export function SecurityKeyEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid email address or leave this field empty.");
      return;
    }
    navigate("/sign-in/security-key/verify", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Security key sign-in · Step 1 of 3" title="Prepare your security key" description="A security key is a physical authenticator that can verify your identity. Enter your account email if you want to identify the account before continuing." footer={<>Use another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose sign-in method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Security key sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 grid grid-cols-3 gap-2">
      {[{ label: "USB", icon: "⌁", detail: "Plug in" }, { label: "NFC", icon: ")))", detail: "Tap to connect" }, { label: "Bluetooth", icon: "ᛒ", detail: "Pair device" }].map(item => <div key={item.label} className="rounded-xl border border-border bg-muted/30 px-2 py-3 text-center"><span className="text-xl font-semibold text-emerald-700 dark:text-emerald-300">{item.icon}</span><p className="mt-1 text-[10px] font-semibold text-foreground">{item.label}</p><p className="mt-0.5 text-[9px] text-muted-foreground">{item.detail}</p></div>)}
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">Preview only. No physical key is accessed, paired or registered.</p>
    </form>
  </AuthFrame>;
}

export function SecurityKeyVerificationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Security key sign-in" title="Start with your account" description="Enter the security key sign-in flow first." footer={<Link to="/sign-in/security-key" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to security key setup</Link>}>
      <Link to="/sign-in/security-key" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Security key sign-in · Step 2 of 3" title="Connect and verify your key" description="A connected browser flow requests a registered authenticator and verifies its cryptographic response. Review the expected steps below." footer={<>Need a different option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose another method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Security key sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    {email ? <div className="mb-4 rounded-xl border border-border bg-muted/30 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Account</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : null}
    <div className="rounded-2xl border border-dashed border-emerald-700/30 bg-muted/30 p-6 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-700/15 bg-card text-3xl text-emerald-700 shadow-sm dark:text-emerald-300">⚿</div>
      <p className="mt-4 text-sm font-semibold text-foreground">Ready for your security key</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">In a real flow, connect your USB key, tap your NFC key or select a supported Bluetooth authenticator when prompted by the browser.</p>
    </div>
    <div className="mt-4 rounded-xl border border-border p-4">
      <p className="text-xs font-semibold text-foreground">Secure verification steps</p>
      <ol className="mt-3 space-y-2 text-xs leading-5 text-muted-foreground">
        <li className="flex gap-2"><span className="font-semibold text-emerald-700">1.</span> A server-generated, one-time challenge is sent to the browser.</li>
        <li className="flex gap-2"><span className="font-semibold text-emerald-700">2.</span> The registered key signs the challenge after user presence/verification.</li>
        <li className="flex gap-2"><span className="font-semibold text-emerald-700">3.</span> The server validates the signature, credential and relying-party details.</li>
      </ol>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/security-key/complete", { state: { email, demo: true, verificationStepComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-4 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No WebAuthn request, hardware access, key challenge, cryptographic validation or session creation occurs.</p>
  </AuthFrame>;
}

export function SecurityKeyCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.verificationStepComplete !== true) {
    return <AuthFrame eyebrow="Security key sign-in" title="Preview not started" description="Complete the account and security key preview steps first." footer={<Link to="/sign-in/security-key" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start security key sign-in</Link>}>
      <Link to="/sign-in/security-key" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start security key preview</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Security key sign-in · Step 3 of 3" title="Security key flow preview completed" description="You have reviewed the security key connection and verification steps. No physical key was read, no identity was verified and you are not signed in." footer={<>Want to use another sign-in method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Security key sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-emerald-700 shadow-sm dark:bg-emerald-900/40 dark:text-emerald-200">✓</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {email ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires WebAuthn/FIDO2 verification with a fresh, unpredictable, single-use server challenge; exact origin and RP ID validation; assertion type and authenticator flag checks (user presence and required user verification); registered credential lookup; signature verification with its stored public key; and sign-counter handling where supported. Reject expired or replayed challenges and create an Aether session only after all checks succeed. The security key's private key must remain on the authenticator and must never be transmitted to Aether.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}


export function GoogleSignInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid Google account email or leave this field empty.");
      return;
    }
    navigate("/sign-in/google/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Google sign-in · Step 1 of 3" title="Continue with Google" description="Use a Google account to access Aether. You can optionally enter the account email you want to use." footer={<>Want another option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose sign-in method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Google sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-xl font-bold text-[#4285F4] shadow-sm">G</span>
      <div><p className="text-sm font-semibold text-foreground">Google Account</p><p className="mt-0.5 text-xs text-muted-foreground">External identity provider</p></div>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Google account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@gmail.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Aether will not contact Google or access your account.</p>
    </form>
  </AuthFrame>;
}

export function GoogleSignInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Google sign-in" title="Start with Google" description="Begin the Google sign-in flow from its first step." footer={<Link to="/sign-in/google" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Google sign-in</Link>}>
      <Link to="/sign-in/google" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Google sign-in · Step 2 of 3" title="Review Google access" description="In a real OAuth flow, Google would show its secure account chooser and consent screen. This preview explains the access request without connecting to Google." footer={<>Prefer a different provider? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose another method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Google sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-lg font-bold text-[#4285F4]">G</span><div><p className="text-sm font-semibold text-foreground">Continue to Aether</p><p className="text-xs text-muted-foreground">Google account connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected account (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account selected. A real Google account chooser would appear here.</p>}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold text-foreground">Requested identity information</p>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Basic profile identity, such as display name and profile identifier.</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Email address, subject to the scopes configured during OAuth integration.</span></div>
        <p className="text-[10px] leading-5 text-muted-foreground">No Gmail, Drive or other Google data access is requested in this preview.</p>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/google/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Google redirect, OAuth consent or token exchange occurs.</p>
  </AuthFrame>;
}

export function GoogleSignInCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Google sign-in" title="Preview not started" description="Complete the Google account preview steps first." footer={<Link to="/sign-in/google" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Google sign-in</Link>}>
      <Link to="/sign-in/google" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Google preview</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Google sign-in · Step 3 of 3" title="Google sign-in preview completed" description="You have reviewed the Google account connection steps. No Google account was connected and you are not signed in." footer={<>Want to try another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Google sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-[#4285F4] shadow-sm dark:bg-emerald-900/40">G</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {email ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires a configured Google OAuth client, an exact redirect URI, unpredictable state and nonce validation, server-side authorization-code exchange, ID-token signature verification, issuer/audience/expiry/nonce claim checks, and secure Aether session creation. Keep the client secret on the server and create a session only after the verified identity is matched to an Aether account.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}


export function MicrosoftSignInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid Microsoft account email or leave this field empty.");
      return;
    }
    navigate("/sign-in/microsoft/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Microsoft sign-in · Step 1 of 3" title="Continue with Microsoft" description="Use a Microsoft personal, work or school account to access Aether. You can optionally enter the account email you want to use." footer={<>Want another option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose sign-in method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Microsoft sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <span className="grid h-11 w-11 grid-cols-2 gap-0.5 rounded-lg p-1.5 shadow-sm"><span className="bg-[#f25022]" /><span className="bg-[#7fba00]" /><span className="bg-[#00a4ef]" /><span className="bg-[#ffb900]" /></span>
      <div><p className="text-sm font-semibold text-foreground">Microsoft Account</p><p className="mt-0.5 text-xs text-muted-foreground">Personal, work or school identity</p></div>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Microsoft account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@outlook.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Aether will not contact Microsoft or access your account.</p>
    </form>
  </AuthFrame>;
}

export function MicrosoftSignInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Microsoft sign-in" title="Start with Microsoft" description="Begin the Microsoft sign-in flow from its first step." footer={<Link to="/sign-in/microsoft" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Microsoft sign-in</Link>}>
      <Link to="/sign-in/microsoft" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Microsoft sign-in · Step 2 of 3" title="Review Microsoft account access" description="In a real OAuth flow, Microsoft would show its secure account picker and consent screen. This preview outlines the identity information without connecting to Microsoft." footer={<>Prefer a different provider? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose another method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Microsoft sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 grid-cols-2 gap-0.5 rounded-lg border border-border bg-background p-2"><span className="bg-[#f25022]" /><span className="bg-[#7fba00]" /><span className="bg-[#00a4ef]" /><span className="bg-[#ffb900]" /></span><div><p className="text-sm font-semibold text-foreground">Continue to Aether</p><p className="text-xs text-muted-foreground">Microsoft identity connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected account (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account selected. A real Microsoft account picker would appear here.</p>}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold text-foreground">Requested identity information</p>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Basic profile details and a stable account identifier.</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Email address, when available and permitted by the configured identity scopes.</span></div>
        <p className="text-[10px] leading-5 text-muted-foreground">No Outlook, OneDrive, Teams or other Microsoft data access is requested in this preview.</p>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/microsoft/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Microsoft redirect, OAuth consent or token exchange occurs.</p>
  </AuthFrame>;
}

export function MicrosoftSignInCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Microsoft sign-in" title="Preview not started" description="Complete the Microsoft account preview steps first." footer={<Link to="/sign-in/microsoft" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Microsoft sign-in</Link>}>
      <Link to="/sign-in/microsoft" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Microsoft preview</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Microsoft sign-in · Step 3 of 3" title="Microsoft sign-in preview completed" description="You have reviewed the Microsoft account connection steps. No Microsoft account was connected and you are not signed in." footer={<>Want to try another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Microsoft sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto grid h-14 w-14 grid-cols-2 gap-0.5 rounded-2xl bg-white p-3 shadow-sm dark:bg-emerald-900/40"><span className="bg-[#f25022]" /><span className="bg-[#7fba00]" /><span className="bg-[#00a4ef]" /><span className="bg-[#ffb900]" /></div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {email ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires Microsoft Entra app registration, the intended tenant configuration and exact redirect URI, unpredictable state and nonce validation, server-side authorization-code exchange, ID-token signature verification, issuer/audience/expiry/nonce claim checks, and secure Aether session creation. Keep credentials server-side and create a session only after the verified identity is matched to an Aether account.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}



export function GitHubSignInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [account, setAccount] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const value = account.trim();
    if (value.includes("@") && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(value)) {
      setError("Enter a valid email address or GitHub username.");
      return;
    }
    if (value && !value.includes("@") && !/^[a-zA-Z0-9-]{1,39}$/.test(value)) {
      setError("Enter a valid GitHub username (letters, numbers and hyphens; up to 39 characters).");
      return;
    }
    navigate("/sign-in/github/authorize", { state: { account: value, demo: true } });
  }

  return <AuthFrame eyebrow="GitHub sign-in · Step 1 of 3" title="Continue with GitHub" description="Enter a GitHub username or email if you want to identify the account in this preview.">
    <div className="mb-6 flex items-center gap-2" aria-label="GitHub sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#171717] text-2xl text-white" aria-hidden="true">⌘</span>
      <div><p className="text-sm font-semibold text-foreground">GitHub account</p><p className="mt-0.5 text-xs text-muted-foreground">Developer identity connection</p></div>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">GitHub username or email <span className="font-normal text-muted-foreground">(optional)</span></span><input value={account} onChange={event => { setAccount(event.target.value); setError(""); }} autoComplete="username" placeholder="octocat or you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. GitHub will not be contacted and no account data will be accessed.</p>
    </form>
  </AuthFrame>;
}

export function GitHubSignInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const account = location.state?.account || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="GitHub sign-in" title="Start with GitHub" description="Begin the GitHub sign-in flow from its first step." footer={<Link to="/sign-in/github" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to GitHub sign-in</Link>}>
      <Link to="/sign-in/github" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="GitHub sign-in · Step 2 of 3" title="Review GitHub access" description="A real OAuth flow would redirect to GitHub so you can authenticate and review the requested permissions. This is a local preview only.">
    <div className="mb-6 flex items-center gap-2" aria-label="GitHub sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#171717] text-xl text-white" aria-hidden="true">⌘</span><div><p className="text-sm font-semibold text-foreground">Authorize Aether</p><p className="text-xs text-muted-foreground">GitHub identity connection preview</p></div></div>
      {account ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Account identifier (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{account}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account identifier selected. GitHub would let you sign in to the account you choose.</p>}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold text-foreground">Minimal identity permissions planned</p>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Read your basic public profile (read:user).</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Read your primary email address when required (user:email).</span></div>
        <p className="text-[10px] leading-5 text-muted-foreground">Repository, organization, workflow and code access are not requested in this sign-in design.</p>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/github/complete", { state: { account, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No GitHub redirect, authorization code or access token is created.</p>
  </AuthFrame>;
}

export function GitHubSignInCompletePreviewPage() {
  const location = useLocation();
  const account = location.state?.account || "";

  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="GitHub sign-in" title="Start with GitHub" description="Complete the GitHub sign-in preview steps before viewing this result." footer={<Link to="/sign-in/github" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to GitHub sign-in</Link>}>
      <Link to="/sign-in/github" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start GitHub sign-in</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="GitHub sign-in · Step 3 of 3" title="GitHub sign-in preview completed" description="You have reviewed the GitHub sign-in steps. No GitHub account was connected and you are not signed in." footer={<>Want another sign-in method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="GitHub sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#171717] text-3xl text-white shadow-sm" aria-hidden="true">⌘</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {account ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{account}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires a registered GitHub OAuth App, an exact callback URL, unpredictable state validation, server-side authorization-code exchange with the client secret kept private, least-privilege scopes, verification of the returned GitHub identity, and secure Aether session creation.</p>
      <div className="mt-4 space-y-2 border-t border-emerald-800/10 pt-4 text-left dark:border-emerald-300/10">
        <p className="text-xs font-semibold text-foreground">Security requirements</p>
        <p className="text-[11px] leading-5 text-muted-foreground">Never expose the OAuth client secret in the browser. Validate the callback state to prevent request forgery, request only read:user and user:email when needed, and never request repository or organization access for basic sign-in.</p>
      </div>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}



export function LinkedInSignInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const value = email.trim();
    if (value && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(value)) {
      setError("Enter a valid email address or leave this field empty.");
      return;
    }
    navigate("/sign-in/linkedin/authorize", { state: { email: value, demo: true } });
  }

  return <AuthFrame eyebrow="LinkedIn sign-in · Step 1 of 3" title="Continue with LinkedIn" description="Optionally enter the email address associated with the LinkedIn account you want to use.">
    <div className="mb-6 flex items-center gap-2" aria-label="LinkedIn sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0A66C2] text-lg font-bold text-white" aria-hidden="true">in</span>
      <div><p className="text-sm font-semibold text-foreground">LinkedIn account</p><p className="mt-0.5 text-xs text-muted-foreground">Professional identity connection</p></div>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Email address <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. LinkedIn will not be contacted and no profile information will be accessed.</p>
    </form>
  </AuthFrame>;
}

export function LinkedInSignInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="LinkedIn sign-in" title="Start with LinkedIn" description="Begin the LinkedIn sign-in flow from its first step." footer={<Link to="/sign-in/linkedin" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to LinkedIn sign-in</Link>}>
      <Link to="/sign-in/linkedin" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="LinkedIn sign-in · Step 2 of 3" title="Review LinkedIn access" description="A real LinkedIn OpenID Connect flow would redirect to LinkedIn so you can authenticate and review the requested identity permissions. This is a local preview only.">
    <div className="mb-6 flex items-center gap-2" aria-label="LinkedIn sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0A66C2] text-base font-bold text-white" aria-hidden="true">in</span><div><p className="text-sm font-semibold text-foreground">Continue to Aether</p><p className="text-xs text-muted-foreground">LinkedIn identity connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Account identifier (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account identifier selected. LinkedIn would let you sign in to the account you choose.</p>}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold text-foreground">OpenID Connect identity permissions planned</p>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>openid — establish the sign-in identity.</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>profile — basic profile claims permitted by the product.</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>email — email address and verification status, when available.</span></div>
        <p className="text-[10px] leading-5 text-muted-foreground">Connections, messages, contacts, job activity and other LinkedIn data are not part of this sign-in design.</p>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/linkedin/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No LinkedIn redirect, consent, authorization code or identity token is created.</p>
  </AuthFrame>;
}

export function LinkedInSignInCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";

  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="LinkedIn sign-in" title="Start with LinkedIn" description="Complete the LinkedIn sign-in preview steps before viewing this result." footer={<Link to="/sign-in/linkedin" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to LinkedIn sign-in</Link>}>
      <Link to="/sign-in/linkedin" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start LinkedIn sign-in</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="LinkedIn sign-in · Step 3 of 3" title="LinkedIn sign-in preview completed" description="You have reviewed the LinkedIn sign-in steps. No LinkedIn account was connected and you are not signed in." footer={<>Want another sign-in method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="LinkedIn sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0A66C2] text-xl font-bold text-white shadow-sm" aria-hidden="true">in</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {email ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires a LinkedIn developer app with approved Sign In with LinkedIn using OpenID Connect product access, an exact redirect URI, unpredictable state and nonce validation, server-side authorization-code exchange, ID-token verification, and secure Aether session creation.</p>
      <div className="mt-4 space-y-2 border-t border-emerald-800/10 pt-4 text-left dark:border-emerald-300/10">
        <p className="text-xs font-semibold text-foreground">Security requirements</p>
        <p className="text-[11px] leading-5 text-muted-foreground">Keep the client secret on the server, validate state and nonce, verify the ID-token signature and issuer, audience, expiry and nonce claims, and confirm the verified subject before creating a session. Request only openid, profile and email scopes required for sign-in.</p>
      </div>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}

export function FacebookSignInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const value = identifier.trim();
    if (value && value.includes("@") && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(value)) {
      setError("Enter a valid email address or leave this field empty.");
      return;
    }
    if (value && !value.includes("@") && !/^\\+?[0-9][0-9\\s().-]{6,18}$/.test(value)) {
      setError("Enter a valid phone number with 7 to 15 digits, or use an email address.");
      return;
    }
    const digits = value.replace(/\\D/g, "");
    if (value && !value.includes("@") && (digits.length < 7 || digits.length > 15)) {
      setError("Phone number must contain between 7 and 15 digits.");
      return;
    }
    navigate("/sign-in/facebook/authorize", { state: { identifier: value, demo: true } });
  }

  return <AuthFrame eyebrow="Facebook sign-in · Step 1 of 3" title="Continue with Facebook" description="Optionally enter the email address or mobile number associated with the Facebook account you want to use.">
    <div className="mb-6 flex items-center gap-2" aria-label="Facebook sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1877F2] text-2xl font-bold text-white" aria-hidden="true">f</span>
      <div><p className="text-sm font-semibold text-foreground">Facebook account</p><p className="mt-0.5 text-xs text-muted-foreground">Social identity connection</p></div>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Email or mobile number <span className="font-normal text-muted-foreground">(optional)</span></span><input value={identifier} onChange={event => { setIdentifier(event.target.value); setError(""); }} autoComplete="username" placeholder="you@example.com or +91 98765 43210" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Facebook will not be contacted and no account data will be accessed.</p>
    </form>
  </AuthFrame>;
}

export function FacebookSignInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const identifier = location.state?.identifier || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Facebook sign-in" title="Start with Facebook" description="Begin the Facebook sign-in flow from its first step." footer={<Link to="/sign-in/facebook" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Facebook sign-in</Link>}>
      <Link to="/sign-in/facebook" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Facebook sign-in · Step 2 of 3" title="Review Facebook access" description="A real Facebook Login flow would redirect to Meta's authorization screen so you can review and approve the requested information. This screen is a local preview only.">
    <div className="mb-6 flex items-center gap-2" aria-label="Facebook sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1877F2] text-xl font-bold text-white" aria-hidden="true">f</span><div><p className="text-sm font-semibold text-foreground">Continue to Aether</p><p className="text-xs text-muted-foreground">Facebook identity connection preview</p></div></div>
      {identifier ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Account identifier (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{identifier}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account identifier selected. Facebook would let you sign in to the account you choose.</p>}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold text-foreground">Basic identity permissions planned</p>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Public profile basics (public_profile).</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Email address, if available and granted (email).</span></div>
        <p className="text-[10px] leading-5 text-muted-foreground">Friends, posts, photos, pages, advertising and other Facebook data are not part of this sign-in design.</p>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/facebook/complete", { state: { identifier, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Meta redirect, consent, access token or identity verification occurs.</p>
  </AuthFrame>;
}

export function FacebookSignInCompletePreviewPage() {
  const location = useLocation();
  const identifier = location.state?.identifier || "";

  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Facebook sign-in" title="Start with Facebook" description="Complete the Facebook sign-in preview steps before viewing this result." footer={<Link to="/sign-in/facebook" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Facebook sign-in</Link>}>
      <Link to="/sign-in/facebook" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Facebook sign-in</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Facebook sign-in · Step 3 of 3" title="Facebook sign-in preview completed" description="You have reviewed the Facebook sign-in steps. No Facebook account was connected and you are not signed in." footer={<>Want another sign-in method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Facebook sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1877F2] text-3xl font-bold text-white shadow-sm" aria-hidden="true">f</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {identifier ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{identifier}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires a Meta developer app, valid app domains, an exact redirect URI and configured Facebook Login settings, unpredictable state validation, server-side authorization-code exchange, access-token validation, and secure Aether session creation. Keep the app secret server-side, request only the permissions needed for sign-in, and create a session only after the returned Facebook identity is verified and matched to an Aether account.</p>
      <div className="mt-4 space-y-2 border-t border-emerald-800/10 pt-4 text-left dark:border-emerald-300/10">
        <p className="text-xs font-semibold text-foreground">Security requirements</p>
        <p className="text-[11px] leading-5 text-muted-foreground">Keep app secrets on the server, validate state on every callback, use HTTPS and exact redirect URI matching, request only public_profile and email when needed, and verify the returned user identity before creating a session. Never request unrelated permissions for basic sign-in.</p>
      </div>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}

export function AppleSignInEntryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.identifier || "");
  const [error, setError] = useState("");

  function handleContinue(event) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (normalizedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalizedEmail)) {
      setError("Enter a valid Apple Account email or leave this field empty.");
      return;
    }
    navigate("/sign-in/apple/authorize", { state: { email: normalizedEmail, demo: true } });
  }

  return <AuthFrame eyebrow="Apple sign-in · Step 1 of 3" title="Continue with Apple" description="Review how Sign in with Apple can be used to access Aether. You can optionally enter the Apple Account email you want to use." footer={<>Want another option? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose sign-in method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Apple sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">1 / 3</span></div>
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-black text-2xl text-white dark:bg-white dark:text-black" aria-hidden="true">●</span>
      <div><p className="text-sm font-semibold text-foreground">Apple Account</p><p className="mt-0.5 text-xs text-muted-foreground">Sign in with Apple identity</p></div>
    </div>
    <form className="space-y-4" onSubmit={handleContinue} noValidate>
      <label className="block space-y-2"><span className="text-sm font-semibold text-foreground">Apple Account email <span className="font-normal text-muted-foreground">(optional)</span></span><input type="email" inputMode="email" autoComplete="email" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
      {error ? <p role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      <button type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue <span className="ml-2" aria-hidden="true">→</span></button>
      <p className="text-center text-[11px] leading-5 text-muted-foreground">UI preview only. Apple will not be contacted and no account information will be shared.</p>
    </form>
  </AuthFrame>;
}

export function AppleSignInAuthorizationPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || "";

  if (!location.state?.demo) {
    return <AuthFrame eyebrow="Apple sign-in" title="Start with Apple" description="Begin the Sign in with Apple flow from its first step." footer={<Link to="/sign-in/apple" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Back to Apple sign-in</Link>}>
      <Link to="/sign-in/apple" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Continue</Link>
    </AuthFrame>;
  }

  return <AuthFrame eyebrow="Apple sign-in · Step 2 of 3" title="Review Apple account sharing" description="A real Sign in with Apple flow would display Apple's secure authentication and consent interface. This preview explains the available identity details without connecting to Apple." footer={<>Prefer a different provider? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Choose another method</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Apple sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-muted" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">2 / 3</span></div>
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-xl text-white dark:bg-white dark:text-black" aria-hidden="true">●</span><div><p className="text-sm font-semibold text-foreground">Sign in to Aether</p><p className="text-xs text-muted-foreground">Apple identity connection preview</p></div></div>
      {email ? <div className="mt-4 rounded-xl bg-muted/50 px-3 py-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Selected account (preview)</p><p className="mt-1 break-all text-sm font-semibold text-foreground">{email}</p></div> : <p className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-xs leading-5 text-muted-foreground">No account selected. Apple's authentication interface would let you choose or confirm an Apple Account.</p>}
      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold text-foreground">Identity details you may share</p>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Your name, when provided during the first authorization.</span></div>
        <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="text-emerald-700 dark:text-emerald-300">✓</span><span>Your email address or an Apple private relay email address.</span></div>
        <p className="text-[10px] leading-5 text-muted-foreground">This preview does not request access to iCloud, Photos, Mail or other Apple services.</p>
      </div>
    </div>
    <button type="button" onClick={() => navigate("/sign-in/apple/complete", { state: { email, demo: true, authorizationPreviewComplete: true } })} className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#075f3f]">Continue to preview result <span className="ml-2" aria-hidden="true">→</span></button>
    <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Demo only. No Apple redirect, consent or identity token verification occurs.</p>
  </AuthFrame>;
}

export function AppleSignInCompletePreviewPage() {
  const location = useLocation();
  const email = location.state?.email || "";
  if (!location.state?.demo || location.state?.authorizationPreviewComplete !== true) {
    return <AuthFrame eyebrow="Apple sign-in" title="Preview not started" description="Complete the Apple Account preview steps first." footer={<Link to="/sign-in/apple" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Start Apple sign-in</Link>}>
      <Link to="/sign-in/apple" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#08734b] text-sm font-semibold text-white">Start Apple preview</Link>
    </AuthFrame>;
  }
  return <AuthFrame eyebrow="Apple sign-in · Step 3 of 3" title="Apple sign-in preview completed" description="You have reviewed the Sign in with Apple steps. No Apple Account was connected and you are not signed in." footer={<>Want to try another method? <Link to="/login/continue" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View sign-in options</Link></>}>
    <div className="mb-6 flex items-center gap-2" aria-label="Apple sign-in progress"><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="h-1.5 flex-1 rounded-full bg-emerald-600" /><span className="ml-1 text-[10px] font-semibold text-muted-foreground">3 / 3</span></div>
    <div className="rounded-2xl border border-emerald-800/15 bg-emerald-50/60 p-5 text-center dark:border-emerald-300/15 dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-black text-3xl text-white shadow-sm dark:bg-white dark:text-black" aria-hidden="true">●</div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">Preview complete</h2>
      {email ? <p className="mt-2 break-all text-sm font-semibold text-emerald-800 dark:text-emerald-200">{email}</p> : null}
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Real sign-in requires Apple Developer configuration, a Services ID, verified domain and exact redirect URI, unpredictable state and nonce validation, server-side authorization-code exchange, identity-token signature verification, issuer/audience/expiry/nonce claim checks, and secure Aether session creation. Keep the private key and client credentials server-side and create a session only after the verified Apple subject is matched to an Aether account.</p>
    </div>
    <Link to="/login" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl border border-border text-sm font-semibold text-foreground transition hover:bg-muted/50">Return to login</Link>
  </AuthFrame>;
}
