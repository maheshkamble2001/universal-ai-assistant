import { Link } from "react-router-dom";
import useTheme from "../../../hooks/useTheme";

export default function UserSettingsPage() {
  const { settings, updateSettings } = useTheme();
  let user = null;
  try { user = JSON.parse(sessionStorage.getItem("user") || "null"); } catch { user = null; }

  const fieldClass = "mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary";

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Account</p><h1 className="mt-1 text-2xl font-bold">My Settings</h1><p className="mt-2 text-sm text-muted-foreground">Manage your personal preferences. These changes do not modify Master Admin settings.</p></div>
          <Link to="/chat" className="rounded-xl border border-border px-4 py-2 text-sm hover:bg-card">← Back to Chat</Link>
        </div>

        <section className="mb-5 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Account information</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your signed-in account details.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">Name</p><p className="mt-1 text-sm font-medium">{user?.name || user?.fullName || "Not provided"}</p></div>
            <div><p className="text-xs text-muted-foreground">Email</p><p className="mt-1 text-sm font-medium">{user?.email || "Not provided"}</p></div>
          </div>
        </section>

        <section className="mb-5 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Appearance & accessibility</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your preferences are saved locally for this signed-in account.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Color theme
              <select className={fieldClass} value={settings.theme} onChange={(event) => updateSettings({ theme: event.target.value })}><option value="dark">Dark</option><option value="light">Light</option></select>
            </label>
            <label className="text-sm font-medium">Text size
              <select className={fieldClass} value={settings.fontSize} onChange={(event) => updateSettings({ fontSize: event.target.value })}><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select>
            </label>
            <label className="text-sm font-medium">Interface density
              <select className={fieldClass} value={settings.density} onChange={(event) => updateSettings({ density: event.target.value })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option><option value="spacious">Spacious</option></select>
            </label>
            <label className="text-sm font-medium">Language preference
              <select className={fieldClass} value={settings.language} onChange={(event) => updateSettings({ language: event.target.value })}><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select>
            </label>
          </div>
          <p className="mt-4 rounded-xl border border-border bg-background p-3 text-xs leading-5 text-muted-foreground">Changes are applied immediately and stored in this browser under your account-specific settings key. They do not grant additional permissions or change shared AI/provider configuration.</p>
        </section>

        <section className="rounded-2xl border border-dashed border-border bg-card/50 p-5">
          <h2 className="text-base font-semibold">More personal controls</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Language & voice output, AI response behavior, chat history, privacy controls, tools and notification preferences will be added when their supporting application settings and server-side policies are ready. They are intentionally not shown as active switches until they can be saved and enforced correctly.</p>
        </section>
      </div>
    </div>
  );
}
