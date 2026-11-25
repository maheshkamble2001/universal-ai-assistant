import { useState } from "react";
import useTheme from "../../../hooks/useTheme";
import { Link, Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import AdminTopNavigation from "./AdminTopNavigation";
import GlobalMenuSearch from "./GlobalMenuSearch";
import { findAdminPage } from "../../../config/adminNavigation";
import { translate } from "../../../i18n/translations";

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme, settings } = useTheme();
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      {mobileOpen && (
        <button type="button" onClick={closeMobileMenu}
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          aria-label="Close navigation menu" />
      )}
      {settings.layout !== "topbar" && <AdminSidebar mobileOpen={mobileOpen} onClose={closeMobileMenu} />}

      <div className={`min-h-screen ${settings.layout === "topbar" ? "" : settings.sidebarPosition === "right" ? "md:mr-64" : "md:ml-64"}`}>
        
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
            <button type="button" onClick={toggleTheme} className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-background" aria-label="Toggle color theme">
              {theme === "dark" ? (settings.language === "mr" ? "लाइट मोड" : settings.language === "hi" ? "लाइट मोड" : "Light mode") : (settings.language === "mr" ? "डार्क मोड" : settings.language === "hi" ? "डार्क मोड" : "Dark mode")}
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-foreground">Master Admin</p>
              <p className="text-xs text-muted-foreground">Administrator</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground"
              aria-label="Master Admin profile" title="Master Admin">A</div>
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
