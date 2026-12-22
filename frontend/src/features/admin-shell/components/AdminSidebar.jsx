import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import { resetSecureTransportSession } from "../../../lib/secureTransport.js";
import { adminNavigation } from "../../../config/adminNavigation";
import useTheme from "../../../hooks/useTheme";
import { translate } from "../../../i18n/translations";

export default function AdminSidebar({ mobileOpen = false, onClose }) {
  const { settings } = useTheme("admin");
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
  const customItemIds = new Set(
    customGroups.flatMap((group) =>
      Array.isArray(group.items) ? group.items : [],
    ),
  );
  const hasCustomMenuOrder = Boolean(settings.menuOrder?.length);
  const menuOrder = hasCustomMenuOrder
    ? settings.menuOrder
    : adminNavigation.map((item) => item.id);
  const groupOrder = ["Workspace", "Project Architecture", "Aether Workflows", "AI Systems", "Knowledge & Data", "People & Access", "Security & Governance", "Platform & Integrations", "Operations & Insights"];
  const visibleNavigation = [...adminNavigation]
    .filter(
      (section) =>
        !hiddenIds.includes(section.id) && !customItemIds.has(section.id),
    )
    .sort((a, b) => {
      const orderOf = (id) => {
        const index = menuOrder.indexOf(id);
        return index < 0 ? Number.MAX_SAFE_INTEGER : index;
      };
      return hasCustomMenuOrder
        ? orderOf(a.id) - orderOf(b.id)
        : groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group) || orderOf(a.id) - orderOf(b.id);
    })
    .map((section) => ({
      ...section,
      children: section.children?.filter(
        (item) => !hiddenIds.includes(item.id) && !customItemIds.has(item.id),
      ),
    }))
    .filter((section) => section.path || section.children?.length);
  const activeSection = visibleNavigation.find((section) =>
    section.children?.some((item) => item.path === location.pathname),
  );
  const [expandedSections, setExpandedSections] = useState(() =>
    activeSection ? [activeSection.id] : [],
  );

  useEffect(() => {
    if (activeSection) {
      setExpandedSections((current) =>
        current.includes(activeSection.id)
          ? current
          : [...current, activeSection.id],
      );
    }
  }, [activeSection?.id]);

  function toggleSection(sectionId) {
    setExpandedSections((current) =>
      current.includes(sectionId)
        ? current.filter((id) => id !== sectionId)
        : [...current, sectionId],
    );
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
      resetSecureTransportSession();

      onClose?.();

      navigate("/login", {
        replace: true,
      });
    }
  };

  return (
    <aside
      data-density={settings.density}
      data-sidebar-position={isRight ? "right" : "left"}
      className={`admin-sidebar fixed inset-y-0 z-50 flex w-64 flex-col border-border bg-card transition-transform duration-300 md:translate-x-0 ${
        isRight
          ? "right-0 border-l border-border/60 shadow-[-8px_0_24px_-12px_rgba(0,0,0,0.18)]"
          : "left-0 border-r border-border/60 shadow-[8px_0_24px_-12px_rgba(0,0,0,0.18)]"
      } ${
        mobileOpen
          ? "translate-x-0"
          : isRight
            ? "translate-x-full"
            : "-translate-x-full"
      }`}
    >
      {/* Scoped styles for scrollbar + smooth submenu animation */}
      <style>{`
        .admin-sidebar-scroll {
          scrollbar-width: thin;
          scrollbar-color: hsl(var(--border)) transparent;
        }
        .admin-sidebar-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .admin-sidebar-scroll::-webkit-scrollbar-thumb {
          background: hsl(var(--border));
          border-radius: 9999px;
        }
        .admin-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: hsl(var(--muted-foreground) / 0.4);
        }
        @keyframes sidebarSlideIn {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .admin-submenu-anim {
          animation: sidebarSlideIn 0.2s ease-out;
        }
        .admin-active-indicator {
          position: absolute;
          left: 0;
          top: 50%;
          height: 22px;
          width: 3px;
          transform: translateY(-50%);
          border-radius: 9999px;
          background: hsl(var(--accent-foreground) / 0.85);
          opacity: 0;
          transition: opacity 0.2s ease;
        }
        .admin-nav-link.is-active .admin-active-indicator {
          opacity: 1;
        }
      `}</style>

      {/* ===== Brand Header ===== */}
      <div className="admin-sidebar-header relative flex items-center gap-3 overflow-hidden border-b border-border px-4 py-4">
        {/* decorative glow — pointer-events-none + inset-0 + -z-10 so it never shifts layout */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-emerald-700/10 via-transparent to-transparent"
        />

        {/* Master Admin identity mark */}
        <div className="admin-brand-mark flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/20 to-slate-900 text-emerald-300 shadow-sm" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.7">
            <path d="M12 2.8 20 6v5.4c0 5-3.2 8.1-8 9.8-4.8-1.7-8-4.8-8-9.8V6l8-3.2Z" />
            <path d="m8.5 12 2.2 2.2 4.8-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Title block — min-w-0 + truncate so it never pushes logo */}
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="truncate text-sm font-bold tracking-tight text-foreground">
            Master Admin
          </h2>
          <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
            Platform Governance
          </p>
        </div>

        {/* Mobile close — absolute so it doesn't eat flex space */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-background hover:text-foreground md:hidden"
          aria-label="Close navigation"
        >
          ✕
        </button>
      </div>

      {/* ===== Navigation ===== */}
      <nav
        aria-label="Admin navigation"
        className="admin-sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 pb-4"
      >
        <NavLink
          to="/chat"
          onClick={onClose}
          className={({ isActive }) =>
            `admin-nav-link group relative mb-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
              isActive
                ? "is-active bg-primary text-primary-foreground shadow-sm"
                : "text-foreground hover:bg-emerald-700/10 hover:text-emerald-800 dark:hover:text-emerald-300"
            }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700/10 text-lg" aria-hidden="true">✦</span>
          <span className="flex-1 truncate">Aether AI</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">Workspace</span>
        </NavLink>
        {visibleNavigation.map((section, index) => {
          const showGroupHeading = index === 0 || visibleNavigation[index - 1]?.group !== section.group;
          const groupHeading = showGroupHeading ? (
            <div className="flex items-center gap-3 px-2 pb-1 pt-5 first:pt-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/65">{section.group || "Administration"}</p>
              <div className="h-px flex-1 bg-border/70" />
            </div>
          ) : null;
          const expanded = expandedSections.includes(section.id);
          const sectionIsActive = activeSection?.id === section.id;

          if (section.path) {
            return (
              <div key={section.id}>
                {groupHeading}
                <NavLink
                to={section.path}
                end={section.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `admin-nav-link group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "is-active bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-emerald-700/10 hover:text-emerald-800 dark:hover:text-emerald-300"
                  }`
                }
              >
                <span className="admin-active-indicator" aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/60 text-lg transition-transform duration-200 group-hover:scale-110"
                >
                  {settings.menuIcons?.[section.id] || section.icon}
                </span>
                <span className="flex-1 truncate">
                  {menuLabel(section.id, section.label)}
                </span>
                </NavLink>
              </div>
            );
          }

          return (
            <section key={section.id} className="space-y-0.5">
              {groupHeading}
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`admin-submenu-${section.id}`}
                onClick={() => toggleSection(section.id)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200 ${
                  sectionIsActive
                    ? "bg-emerald-700/10 text-emerald-800 dark:text-emerald-300"
                    : "text-foreground hover:bg-background"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/60 text-lg transition-transform duration-200 group-hover:scale-110"
                >
                  {settings.menuIcons?.[section.id] || section.icon}
                </span>
                <span className="flex-1 truncate">
                  {menuLabel(section.id, section.label)}
                </span>
                <span
                  aria-hidden="true"
                  className={`text-xs transition-transform duration-300 ${
                    expanded ? "rotate-90" : ""
                  }`}
                >
                  ›
                </span>
              </button>

              {expanded && (
                <div
                  id={`admin-submenu-${section.id}`}
                  className="admin-submenu-anim ml-5 space-y-0.5 border-l border-border/70 pl-3"
                >
                  {[...(section.children || [])]
                    .sort((a, b) => {
                      const ids =
                        settings.submenuOrder?.[section.id] ||
                        section.children.map((item) => item.id);
                      return ids.indexOf(a.id) - ids.indexOf(b.id);
                    })
                    .map((item) =>
                      item.path ? (
                        <NavLink
                          key={item.id}
                          to={item.path}
                          onClick={onClose}
                          className={({ isActive }) =>
                            `group/sub relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-all duration-150 ${
                              isActive
                                ? "bg-emerald-700/10 font-semibold text-emerald-800 dark:text-emerald-300"
                                : "text-muted-foreground hover:translate-x-0.5 hover:bg-background hover:text-foreground"
                            }`
                          }
                        >
                          {settings.menuIcons?.[item.id] ? (
                            <span
                              className="text-sm opacity-80"
                              aria-hidden="true"
                            >
                              {settings.menuIcons[item.id]}
                            </span>
                          ) : (
                            <span
                              className="h-1 w-1 rounded-full bg-current opacity-40"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">
                            {menuLabel(item.id, item.label)}
                          </span>
                        </NavLink>
                      ) : (
                        <div
                          key={item.id}
                          aria-disabled="true"
                          title="Planned for a future development phase"
                          className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground/60"
                        >
                          <span className="truncate">
                            {menuLabel(item.id, item.label)}
                          </span>
                          <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                            Soon
                          </span>
                        </div>
                      ),
                    )}
                </div>
              )}
            </section>
          );
        })}

        {customGroups
          .filter((group) => group.items?.length)
          .map((group) => (
            <section key={group.id} className="space-y-1 pt-3">
              <p className="flex items-center gap-2 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70">
                <span aria-hidden="true" className="text-sm">
                  {group.icon || "✦"}
                </span>
                {group.label}
              </p>
              {group.items
                .filter((id) => !hiddenIds.includes(id))
                .map((itemId) => {
                  const item = adminNavigation
                    .flatMap((section) => [
                      ...(section.path ? [{ ...section }] : []),
                      ...(section.children || []),
                    ])
                    .find((entry) => entry.id === itemId && entry.path);
                  if (!item) return null;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-200 ${
                          isActive
                            ? "bg-accent/90 font-semibold text-accent-foreground shadow-sm"
                            : "text-muted-foreground hover:translate-x-0.5 hover:bg-background hover:text-foreground"
                        }`
                      }
                    >
                      <span
                        aria-hidden="true"
                        className="w-6 text-center text-base transition-transform group-hover:scale-110"
                      >
                        {settings.menuIcons?.[item.id] || item.icon || "•"}
                      </span>
                      <span className="truncate">
                        {menuLabel(item.id, item.label)}
                      </span>
                    </NavLink>
                  );
                })}
            </section>
          ))}
      </nav>

      {/* ===== Footer ===== */}
      <div className="border-t border-border p-4">
        <div className="mb-3 rounded-xl border border-border/60 bg-gradient-to-br from-background to-background/40 p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm">
              👑
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                {t("master-admin")}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                Full platform control
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 transition-all duration-200 hover:bg-red-50 hover:pl-4 dark:hover:bg-red-950/30"
        >
          <span
            className="text-lg transition-transform group-hover:-translate-x-0.5"
            aria-hidden="true"
          >
            ↪
          </span>
          Logout
        </button>
      </div>
    </aside>
  );
}
