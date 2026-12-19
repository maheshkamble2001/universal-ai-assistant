import { useState } from "react";
import { useNavigate } from "react-router-dom";
import useAuthSession from "../../auth/hooks/useAuthSession";
import useTheme from "../../../hooks/useTheme";
import { Link, Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import AdminTopNavigation from "./AdminTopNavigation";
import GlobalMenuSearch from "./GlobalMenuSearch";
import { findAdminPage } from "../../../config/adminNavigation";
import { translate } from "../../../i18n/translations";

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useAuthSession();
  const { theme, toggleTheme, settings } = useTheme("admin");
  const location = useLocation();
  const pageInfo = findAdminPage(location.pathname);
  const menuLabels = settings.menuLabels || {};
  const t = (key) => translate(key, settings.language);
  const pagePreset = settings.pageLayoutPresets?.[location.pathname] || "standard";
  const page = {
    ...pageInfo,
    pageTitle: menuLabels[pageInfo.id] || pageInfo.pageTitle,
    sectionLabel: menuLabels[pageInfo.sectionId] || pageInfo.sectionLabel,
  };

  function closeMobileMenu() {
    setMobileOpen(false);
  }

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
    } catch {
      // Local credentials are cleared by the session hook even if the API is unavailable.
    } finally {
      navigate("/login", { replace: true });
      setSigningOut(false);
    }
  }

  const displayName = user?.name || user?.full_name || "Master Admin";
  const displayEmail = user?.email || "Signed-in account";
  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || "A";

  return (
    <div data-experience="master-admin" className="master-admin-shell min-h-screen bg-background text-foreground">
      {mobileOpen && (
        <button type="button" onClick={closeMobileMenu}
          className="fixed inset-0 z-40 bg-foreground/40 md:hidden"
          aria-label="Close navigation menu" />
      )}
      {settings.layout !== "topbar" && <AdminSidebar mobileOpen={mobileOpen} onClose={closeMobileMenu} />}

      <div className={`min-h-screen ${settings.layout === "topbar" ? "" : settings.sidebarPosition === "right" ? (settings.projectDesign === "futuristic" ? "md:mr-[17.5rem]" : "md:mr-64") : (settings.projectDesign === "futuristic" ? "md:ml-[17.5rem]" : "md:ml-64")}`}>
        
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {settings.layout !== "topbar" && <button type="button" onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-background md:hidden"
              aria-label="Open navigation menu">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>}
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <Link to="/admin" className="shrink-0 hover:text-accent-foreground">{t("overview")}</Link>
                {page.sectionLabel !== "Overview" && <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate">{page.sectionLabel}</span>
                </>}
              </nav>
              <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">{page.pageTitle}</h1>
            </div>
          </div>
          <div className="ml-3 flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                  <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />
                </svg>
              )}
            </button>
            <GlobalMenuSearch />
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl border border-border bg-background p-1.5 hover:bg-accent/40" aria-label="Open profile menu">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{avatarLetter}</span>
                <span className="hidden max-w-40 pr-2 text-left sm:block"><span className="block truncate text-xs font-semibold text-foreground">{displayName}</span><span className="block truncate text-[10px] text-muted-foreground">{displayEmail}</span></span>
                <span className="pr-1 text-xs text-muted-foreground" aria-hidden="true">▾</span>
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-border bg-card p-2 shadow-xl">
                <div className="border-b border-border px-3 py-2"><p className="truncate text-sm font-semibold text-foreground">{displayName}</p><p className="truncate text-xs text-muted-foreground">{displayEmail}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-accent">{user?.isMasterAdmin ? "Master Admin" : "Account"}</p></div>
                <Link to="/admin/settings" className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-accent"><span aria-hidden="true">⚙</span> Settings & Preferences</Link>
                <Link to="/admin" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-background"><span aria-hidden="true">◉</span> Admin workspace</Link>
                <button type="button" onClick={handleLogout} disabled={signingOut} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-500/10 disabled:cursor-wait disabled:opacity-60"><span aria-hidden="true">↪</span>{signingOut ? "Signing out…" : "Sign out"}</button>
              </div>
            </details>
          </div>
        </header>
        {settings.layout === "topbar" && <AdminTopNavigation />}
        <main data-page-layout={pagePreset} className={`admin-workspace mx-auto w-full ${settings.layout === "wide" ? "max-w-none" : "max-w-[1600px]"} ${settings.layout === "compact" ? "p-2 sm:p-3" : "p-4 sm:p-6 lg:p-8"}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
