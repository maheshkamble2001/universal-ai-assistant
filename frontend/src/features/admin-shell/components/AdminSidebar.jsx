import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import { adminNavigation } from "../../../config/adminNavigation";
import useTheme from "../../../hooks/useTheme";
import { translate } from "../../../i18n/translations";

export default function AdminSidebar({ mobileOpen = false, onClose }) {
  const { settings } = useTheme();
  const isRight = settings.sidebarPosition === "right";
  const t = (key) => translate(key, settings.language);
  const menuLabel = (id, fallback) => {
    const customLabel = settings.menuLabels?.[id];
    if (customLabel) return customLabel;
    const translated = translate(id, settings.language);
    return translated && translated !== id ? translated : fallback;
  };
  const navigate = useNavigate();
  const location = useLocation();
  const hiddenIds = settings.hiddenMenuIds || [];
  const customGroups = settings.customMenuGroups || [];
  const customItemIds = new Set(customGroups.flatMap((group) => Array.isArray(group.items) ? group.items : []));
  const menuOrder = settings.menuOrder?.length ? settings.menuOrder : adminNavigation.map((item) => item.id);
  const visibleNavigation = [...adminNavigation]
    .filter((section) => !hiddenIds.includes(section.id) && !customItemIds.has(section.id))
    .sort((a, b) => menuOrder.indexOf(a.id) - menuOrder.indexOf(b.id))
    .map((section) => ({ ...section, children: section.children?.filter((item) => !hiddenIds.includes(item.id) && !customItemIds.has(item.id)) }))
    .filter((section) => section.path || section.children?.length);
  const activeSection = visibleNavigation.find((section) =>
    section.children?.some((item) => item.path === location.pathname)
  );
  const [expandedSections, setExpandedSections] = useState(() => (
    activeSection ? [activeSection.id] : []
  ));

  useEffect(() => {
    if (activeSection) {
      setExpandedSections((current) => current.includes(activeSection.id)
        ? current
        : [...current, activeSection.id]);
    }
  }, [activeSection?.id]);

  function toggleSection(sectionId) {
    setExpandedSections((current) => current.includes(sectionId)
      ? current.filter((id) => id !== sectionId)
      : [...current, sectionId]);
  }

  const handleLogout = async () => {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
      });
    } catch (error) {
      console.error("Logout API failed:", error);
    } finally {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");

      onClose?.();

      navigate("/login", {
        replace: true,
      });
    }
  };

  return (
    <aside data-density={settings.density} data-sidebar-position={isRight ? "right" : "left"} className={`admin-sidebar fixed inset-y-0 z-50 flex w-64 flex-col bg-card transition-transform duration-200 md:translate-x-0 ${
      isRight ? "right-0 border-l border-border" : "left-0 border-r border-border"
    } ${mobileOpen ? "translate-x-0" : isRight ? "translate-x-full" : "-translate-x-full"}`}>
      <div className="admin-sidebar-header flex items-center gap-3 border-b border-border px-4 py-4">
        <div className="admin-brand-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" aria-hidden="true">
          <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
            <path d="M24 4.5 41 14.25v19.5L24 43.5 7 33.75v-19.5L24 4.5Z" stroke="currentColor" strokeWidth="1.7" />
            <path d="m15 30 9-18 9 18M18.4 23.2h11.2M14.5 34h19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="2.2" fill="currentColor" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-foreground">Universal AI</h2>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Control Center</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-background md:hidden" aria-label="Close navigation">✕</button>
      </div>

      <div className="px-4 pb-2 pt-5">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("platform-management")}</p>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {visibleNavigation.map((section) => {
          const expanded = expandedSections.includes(section.id);
          if (section.path) {
            return (
              <NavLink key={section.id} to={section.path} end={section.end} onClick={onClose}
                className={({ isActive }) => `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                  isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-background hover:text-foreground"
                }`}>
                <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg text-lg">{settings.menuIcons?.[section.id] || section.icon}</span>
                <span className="flex-1">{menuLabel(section.id, section.label)}</span>
              </NavLink>
            );
          }
          return (
            <section key={section.id} className="space-y-1">
              <button type="button" aria-expanded={expanded} aria-controls={`admin-submenu-${section.id}`}
                onClick={() => toggleSection(section.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition-colors ${
                  activeSection?.id === section.id ? "text-accent-foreground" : "text-foreground hover:bg-background"
                }`}>
                <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg text-lg">{settings.menuIcons?.[section.id] || section.icon}</span>
                <span className="flex-1">{menuLabel(section.id, section.label)}</span>
                <span aria-hidden="true" className={`text-xs transition-transform ${expanded ? "rotate-90" : ""}`}>›</span>
              </button>
              {expanded && (
                <div id={`admin-submenu-${section.id}`} className="ml-5 space-y-1 border-l border-border pl-3">
                  {[...(section.children || [])].sort((a, b) => { const ids = settings.submenuOrder?.[section.id] || section.children.map((item) => item.id); return ids.indexOf(a.id) - ids.indexOf(b.id); }).map((item) => item.path ? (
                    <NavLink key={item.id} to={item.path} onClick={onClose}
                      className={({ isActive }) => `flex items-center rounded-lg px-3 py-2.5 text-sm transition-colors ${
                        isActive ? "bg-accent font-semibold text-accent-foreground" : "text-muted-foreground hover:bg-background hover:text-foreground"
                      }`}>
                      <span className="admin-submenu-label">
                        {settings.menuIcons?.[item.id] && <span className="admin-submenu-icon" aria-hidden="true">{settings.menuIcons[item.id]}</span>}
                        <span>{menuLabel(item.id, item.label)}</span>
                      </span>
                    </NavLink>
                  ) : (
                    <div key={item.id} aria-disabled="true" title="Planned for a future development phase"
                      className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm text-muted-foreground">
                      <span className="admin-submenu-label"><span>{menuLabel(item.id, item.label)}</span></span>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Planned</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {customGroups.filter((group) => group.items?.length).map((group) => (
          <section key={group.id} className="space-y-1 pt-2">
            <p className="flex items-center gap-3 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span aria-hidden="true" className="text-base">{group.icon || "✦"}</span>{group.label}
            </p>
            {group.items.filter((id) => !hiddenIds.includes(id)).map((itemId) => {
              const item = adminNavigation.flatMap((section) => [
                ...(section.path ? [{ ...section }] : []),
                ...(section.children || []),
              ]).find((entry) => entry.id === itemId && entry.path);
              if (!item) return null;
              return (
                <NavLink key={item.id} to={item.path} onClick={onClose}
                  className={({ isActive }) => "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors " + (isActive ? "bg-accent font-semibold text-accent-foreground" : "text-muted-foreground hover:bg-background hover:text-foreground")}>
                  <span aria-hidden="true" className="w-8 text-center">{settings.menuIcons?.[item.id] || item.icon || "•"}</span>
                  <span>{menuLabel(item.id, item.label)}</span>
                </NavLink>
              );
            })}
          </section>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-3 rounded-xl bg-background p-3">
          <p className="text-xs font-semibold text-foreground">{t("master-admin")}</p>
          <p className="mt-1 text-xs text-muted-foreground">Full platform control</p>
        </div>
        <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50">
          <span className="text-lg" aria-hidden="true">↪</span>Logout
        </button>
      </div>
    </aside>
  );
}
