import { useMemo } from "react";
import { adminNavigation } from "../../../config/adminNavigation";
import useTheme from "../../../hooks/useTheme";

function move(items, id, direction) {
  const index = items.indexOf(id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return items;
  const result = [...items];
  [result[index], result[nextIndex]] = [result[nextIndex], result[index]];
  return result;
}

export default function MenuManager({ onChange }) {
  const { settings, updateSettings } = useTheme();
  const hidden = settings.hiddenMenuIds || [];
  const order = settings.menuOrder?.length ? settings.menuOrder : adminNavigation.map((item) => item.id);
  const childOrder = settings.submenuOrder || {};
  const labels = settings.menuLabels || {};
  const update = (patch) => { updateSettings(patch); onChange?.(); };
  const sections = useMemo(() => [...adminNavigation]
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), [order]);

  function toggleVisibility(id) {
    update({ hiddenMenuIds: hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id] });
  }
  function moveSection(id, direction) {
    update({ menuOrder: move(sections.map((item) => item.id), id, direction) });
  }
  function moveChild(section, id, direction) {
    const current = childOrder[section.id] || section.children.map((item) => item.id);
    update({ submenuOrder: { ...childOrder, [section.id]: move(current, id, direction) } });
  }
  function rename(id, value) {
    update({ menuLabels: { ...labels, [id]: value } });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Rename, hide, show and reorder menus or submenus. These settings only change navigation presentation; they do not change route permissions or grant access to protected pages.</p>
      {sections.map((section, index) => {
        const children = section.children || [];
        const ids = childOrder[section.id] || children.map((item) => item.id);
        const sortedChildren = [...children].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        return (
          <section key={section.id} className="rounded-xl border border-border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => toggleVisibility(section.id)} className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold text-foreground">{hidden.includes(section.id) ? "○" : "●"} {labels[section.id] || section.label}</span>
                <span className="text-xs text-muted-foreground">{hidden.includes(section.id) ? "Hidden from sidebar" : "Visible in sidebar"}</span>
              </button>
              <input aria-label={`Rename ${section.label}`} value={labels[section.id] ?? section.label} onChange={(event) => rename(section.id, event.target.value)} className="w-36 rounded border border-border bg-background px-2 py-1 text-xs text-foreground" />
              <button type="button" disabled={index === 0} onClick={() => moveSection(section.id, -1)} className="rounded border border-border px-2 py-1 text-sm disabled:opacity-30" aria-label={`Move ${section.label} up`}>↑</button>
              <button type="button" disabled={index === sections.length - 1} onClick={() => moveSection(section.id, 1)} className="rounded border border-border px-2 py-1 text-sm disabled:opacity-30" aria-label={`Move ${section.label} down`}>↓</button>
            </div>
            {children.length > 0 && !hidden.includes(section.id) && (
              <div className="mt-3 space-y-1 border-l border-border pl-3">
                {sortedChildren.map((item, childIndex) => (
                  <div key={item.id} className="flex flex-wrap items-center gap-2 rounded-lg px-2 py-2 hover:bg-background">
                    <button type="button" onClick={() => toggleVisibility(item.id)} className="min-w-0 flex-1 text-left text-sm text-foreground">
                      <span className="mr-2 text-muted-foreground">{hidden.includes(item.id) ? "○" : "●"}</span>{labels[item.id] || item.label}
                      {!item.path && <span className="ml-2 text-[10px] text-muted-foreground">Planned</span>}
                    </button>
                    <input aria-label={`Rename ${item.label}`} value={labels[item.id] ?? item.label} onChange={(event) => rename(item.id, event.target.value)} className="w-32 rounded border border-border bg-background px-2 py-1 text-xs text-foreground" />
                    <button type="button" disabled={childIndex === 0} onClick={() => moveChild(section, item.id, -1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-30" aria-label={`Move ${item.label} up`}>↑</button>
                    <button type="button" disabled={childIndex === sortedChildren.length - 1} onClick={() => moveChild(section, item.id, 1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-30" aria-label={`Move ${item.label} down`}>↓</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
      <button type="button" onClick={() => update({ hiddenMenuIds: [], menuOrder: adminNavigation.map((item) => item.id), submenuOrder: {}, menuLabels: {} })} className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-background">Reset menu names, order & visibility</button>
    </div>
  );
}
