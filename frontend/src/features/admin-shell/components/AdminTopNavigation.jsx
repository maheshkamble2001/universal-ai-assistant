import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { adminNavigation } from "../../../config/adminNavigation";
import useTheme from "../../../hooks/useTheme";
import { translate } from "../../../i18n/translations";

export default function AdminTopNavigation() {
  const { settings } = useTheme("admin");
  const t = (key) => translate(key, settings.language);
  const location = useLocation();

  const hidden = settings.hiddenMenuIds || [];
  const order = settings.menuOrder?.length
    ? settings.menuOrder
    : adminNavigation.map((item) => item.id);

  const sections = [...adminNavigation]
    .filter((section) => !hidden.includes(section.id))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  // Track which dropdown is open (only one at a time)
  const [openId, setOpenId] = useState(null);
  const navRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setOpenId(null);
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") setOpenId(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Close dropdown whenever the route changes
  useEffect(() => {
    setOpenId(null);
  }, [location.pathname]);

  const isSectionActive = (section) =>
    section.path === location.pathname ||
    section.children?.some((child) => child.path === location.pathname);

  return (
    <nav
      aria-label="Admin top navigation"
      ref={navRef}
      className="admin-top-navigation sticky top-0 z-40 border-b border-border/60 bg-card/95 px-4 py-2 backdrop-blur-xl sm:px-6"
    >
      <style>{`
        @keyframes topNavDropdownIn {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .admin-top-dropdown-anim {
          animation: topNavDropdownIn 0.18s ease-out;
        }
        .admin-top-nav-scroll {
          scrollbar-width: thin;
          scrollbar-color: hsl(var(--border)) transparent;
        }
        .admin-top-nav-scroll::-webkit-scrollbar { width: 6px; }
        .admin-top-nav-scroll::-webkit-scrollbar-thumb {
          background: hsl(var(--border));
          border-radius: 9999px;
        }
      `}</style>

      <div className="admin-top-nav-scroll flex min-w-0 flex-wrap items-center gap-1.5">
        {sections.map((section) => {
          const label =
            settings.menuLabels?.[section.id] || t(section.id) || section.label;

          const children = (section.children || [])
            .filter((item) => !hidden.includes(item.id))
            .sort((a, b) => {
              const ids =
                settings.submenuOrder?.[section.id] ||
                section.children.map((item) => item.id);
              return ids.indexOf(a.id) - ids.indexOf(b.id);
            });

          const active = isSectionActive(section);

          // ---- Single link (no children) ----
          if (section.path) {
            return (
              <NavLink
                key={section.id}
                to={section.path}
                end={section.end}
                className={({ isActive }) =>
                  `group relative flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-accent/90 text-accent-foreground shadow-sm shadow-accent/20"
                      : "text-muted-foreground hover:bg-background hover:text-foreground"
                  }`
                }
              >
                <span
                  aria-hidden="true"
                  className="text-base transition-transform duration-200 group-hover:scale-110"
                >
                  {settings.menuIcons?.[section.id] || section.icon}
                </span>
                <span className="truncate">{label}</span>
              </NavLink>
            );
          }

          // ---- Dropdown group ----
          const isOpen = openId === section.id;

          return (
            <div key={section.id} className="admin-top-navigation-group relative">
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : section.id)}
                className={`group flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                  active
                    ? "bg-accent/10 text-accent-foreground"
                    : "text-muted-foreground hover:bg-background hover:text-foreground"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="text-base transition-transform duration-200 group-hover:scale-110"
                >
                  {settings.menuIcons?.[section.id] || section.icon}
                </span>
                <span className="truncate">{label}</span>
                <span
                  aria-hidden="true"
                  className={`text-[10px] transition-transform duration-300 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                >
                  ▾
                </span>
              </button>

              {isOpen && (
                <div
                  role="menu"
                  className="admin-top-dropdown-anim absolute left-0 top-full z-50 mt-1.5 max-h-80 min-w-60 overflow-y-auto rounded-xl border border-border/70 bg-card/95 p-1.5 shadow-2xl shadow-black/10 backdrop-blur-xl"
                >
                  {children.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-muted-foreground">
                      No items
                    </p>
                  ) : (
                    children.map((item) =>
                      item.path ? (
                        <NavLink
                          key={item.id}
                          to={item.path}
                          role="menuitem"
                          onClick={() => setOpenId(null)}
                          className={({ isActive }) =>
                            `group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all duration-150 ${
                              isActive
                                ? "bg-accent/90 font-semibold text-accent-foreground shadow-sm"
                                : "text-muted-foreground hover:translate-x-0.5 hover:bg-background hover:text-foreground"
                            }`
                          }
                        >
                          <span
                            aria-hidden="true"
                            className="flex w-5 shrink-0 items-center justify-center text-base transition-transform group-hover:scale-110"
                          >
                            {settings.menuIcons?.[item.id] ||
                              item.icon ||
                              "•"}
                          </span>
                          <span className="truncate">
                            {settings.menuLabels?.[item.id] || t(item.id) || item.label}
                          </span>
                        </NavLink>
                      ) : (
                        <div
                          key={item.id}
                          role="menuitem"
                          aria-disabled="true"
                          title="Planned for a future development phase"
                          className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground/60"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="flex w-5 shrink-0 items-center justify-center text-base opacity-60"
                            >
                              {settings.menuIcons?.[item.id] ||
                                item.icon ||
                                "•"}
                            </span>
                            <span className="truncate">
                              {settings.menuLabels?.[item.id] ||
                                t(item.id) ||
                                item.label}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                            Soon
                          </span>
                        </div>
                      )
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}