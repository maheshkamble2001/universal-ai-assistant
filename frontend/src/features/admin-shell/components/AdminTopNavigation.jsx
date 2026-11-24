import { Link } from "react-router-dom";
import { adminNavigation } from "../../../config/adminNavigation";
import useTheme from "../../../hooks/useTheme";
import { translate } from "../../../i18n/translations";

export default function AdminTopNavigation() {
  const { settings } = useTheme();
  const t = (key) => translate(key, settings.language);
  const hidden = settings.hiddenMenuIds || [];
  const order = settings.menuOrder?.length ? settings.menuOrder : adminNavigation.map((item) => item.id);
  const sections = [...adminNavigation]
    .filter((section) => !hidden.includes(section.id))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  return (
    <nav aria-label="Admin top navigation" className="admin-top-navigation border-b border-border bg-card px-4 py-2 sm:px-6">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {sections.map((section) => {
          const label = settings.menuLabels?.[section.id] || t(section.id);
          const children = (section.children || [])
            .filter((item) => !hidden.includes(item.id))
            .sort((a, b) => {
              const ids = settings.submenuOrder?.[section.id] || section.children.map((item) => item.id);
              return ids.indexOf(a.id) - ids.indexOf(b.id);
            });
          if (section.path) {
            return <Link key={section.id} to={section.path} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-background hover:text-foreground">{settings.menuIcons?.[section.id] || section.icon} {label}</Link>;
          }
          return (
            <details key={section.id} className="admin-top-navigation-group relative">
              <summary className="cursor-pointer list-none rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-background hover:text-foreground">
                {section.icon} {label} <span aria-hidden="true" className="ml-1 text-xs">▾</span>
              </summary>
              <div className="absolute left-0 top-full z-40 mt-1 max-h-80 min-w-60 overflow-y-auto rounded-xl border border-border bg-card p-2 shadow-xl">
                {children.map((item) => (
                  item.path
                    ? <Link key={item.id} to={item.path} className="block rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-background hover:text-foreground">{settings.menuIcons?.[item.id] || item.icon || "•"} {settings.menuLabels?.[item.id] || t(item.id)}</Link>
                    : <span key={item.id} className="block rounded-lg px-3 py-2 text-sm text-muted-foreground/60">{settings.menuLabels?.[item.id] || item.label} · Planned</span>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </nav>
  );
}
