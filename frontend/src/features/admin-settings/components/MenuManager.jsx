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

const routeItems = adminNavigation.flatMap((section) => [
  ...(section.path ? [{ ...section, sectionId: null }] : []),
  ...(section.children || []).filter((item) => item.path).map((item) => ({ ...item, sectionId: section.id })),
]);

export default function MenuManager({ onChange }) {
  const { settings, updateSettings } = useTheme();
  const hidden = settings.hiddenMenuIds || [];
  const order = settings.menuOrder?.length ? settings.menuOrder : adminNavigation.map((item) => item.id);
  const childOrder = settings.submenuOrder || {};
  const labels = settings.menuLabels || {};
  const icons = settings.menuIcons || {};
  const customGroups = settings.customMenuGroups || [];
  const update = (patch) => { updateSettings(patch); onChange?.(); };
  const sections = useMemo(() => [...adminNavigation].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), [order]);
  const assignedIds = new Set(customGroups.flatMap((group) => Array.isArray(group.items) ? group.items : []));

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
    update({ menuLabels: { ...labels, [id]: value.slice(0, 48) } });
  }
  function setIcon(id, value) {
    update({ menuIcons: { ...icons, [id]: value.slice(0, 8) } });
  }
  function onDragStart(event, id, parentId = null) {
    event.dataTransfer.setData("text/plain", JSON.stringify({ id, parentId }));
    event.dataTransfer.effectAllowed = "move";
  }
  function onDrop(event, targetId, parentId = null) {
    event.preventDefault();
    try {
      const dragged = JSON.parse(event.dataTransfer.getData("text/plain"));
      if (dragged.parentId !== parentId || dragged.id === targetId) return;
      if (parentId) {
        const section = adminNavigation.find((item) => item.id === parentId);
        if (!section) return;
        const ids = [...(childOrder[parentId] || section.children.map((item) => item.id))];
        const from = ids.indexOf(dragged.id), to = ids.indexOf(targetId);
        if (from < 0 || to < 0) return;
        ids.splice(to, 0, ids.splice(from, 1)[0]);
        update({ submenuOrder: { ...childOrder, [parentId]: ids } });
      } else {
        const ids = [...sections.map((item) => item.id)];
        const from = ids.indexOf(dragged.id), to = ids.indexOf(targetId);
        if (from < 0 || to < 0) return;
        ids.splice(to, 0, ids.splice(from, 1)[0]);
        update({ menuOrder: ids });
      }
    } catch { /* Ignore malformed drag payloads. */ }
  }
  function addGroup() {
    update({ customMenuGroups: [...customGroups, { id: `custom-${Date.now()}`, label: "New group", icon: "✦", items: [] }] });
  }
  function updateGroup(groupId, transform) {
    update({ customMenuGroups: customGroups.map((group) => group.id === groupId ? transform(group) : group) });
  }
  function addItem(groupId, itemId) {
    if (!itemId || assignedIds.has(itemId)) return;
    updateGroup(groupId, (group) => ({ ...group, items: [...(group.items || []), itemId] }));
  }
  function removeItem(groupId, itemId) {
    updateGroup(groupId, (group) => ({ ...group, items: (group.items || []).filter((id) => id !== itemId) }));
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Drag rows to reorder. Rename items, change icons, hide entries or create custom groups. Custom groups can contain existing Admin pages only; routes and permissions are never created or changed.</p>
      {sections.map((section, index) => {
        const children = section.children || [];
        const ids = childOrder[section.id] || children.map((item) => item.id);
        const sortedChildren = [...children].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        return (
          <section key={section.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => onDrop(event, section.id)}
            className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm transition hover:border-violet-400/30">
            <div draggable onDragStart={(event) => onDragStart(event, section.id)} className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="cursor-grab px-1 text-muted-foreground">⠿</span>
              <button type="button" onClick={() => toggleVisibility(section.id)} className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold text-foreground">{hidden.includes(section.id) ? "○" : "●"} {labels[section.id] || section.label}</span>
                <span className="text-xs text-muted-foreground">{hidden.includes(section.id) ? "Hidden from navigation" : "Visible in navigation"}</span>
              </button>
              <input aria-label={`Icon for ${section.label}`} value={icons[section.id] ?? section.icon ?? ""} onChange={(event) => setIcon(section.id, event.target.value)} className="w-12 rounded-lg border border-border bg-background px-2 py-2 text-center text-sm text-foreground outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15" />
              <input aria-label={`Rename ${section.label}`} value={labels[section.id] ?? section.label} onChange={(event) => rename(section.id, event.target.value)} className="w-36 rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15" />
              <button type="button" disabled={index === 0} onClick={() => moveSection(section.id, -1)} className="rounded border border-border px-2 py-1 text-sm disabled:opacity-30" aria-label="Move up">↑</button>
              <button type="button" disabled={index === sections.length - 1} onClick={() => moveSection(section.id, 1)} className="rounded border border-border px-2 py-1 text-sm disabled:opacity-30" aria-label="Move down">↓</button>
            </div>
            {children.length > 0 && !hidden.includes(section.id) && (
              <div className="mt-3 space-y-1 border-l border-border pl-3">
                {sortedChildren.map((item, childIndex) => (
                  <div key={item.id} draggable onDragStart={(event) => onDragStart(event, item.id, section.id)}
                    onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.stopPropagation(); onDrop(event, item.id, section.id); }}
                    className="flex flex-wrap items-center gap-2 rounded-lg px-2 py-2 hover:bg-background">
                    <span aria-hidden="true" className="cursor-grab text-muted-foreground">⠿</span>
                    <button type="button" onClick={() => toggleVisibility(item.id)} className="min-w-0 flex-1 text-left text-sm text-foreground">
                      <span className="mr-2 text-muted-foreground">{hidden.includes(item.id) ? "○" : "●"}</span>{labels[item.id] || item.label}
                    </button>
                    <input aria-label={`Icon for ${item.label}`} value={icons[item.id] ?? item.icon ?? ""} onChange={(event) => setIcon(item.id, event.target.value)} className="w-12 rounded border border-border bg-background px-2 py-1 text-center text-sm" />
                    <input aria-label={`Rename ${item.label}`} value={labels[item.id] ?? item.label} onChange={(event) => rename(item.id, event.target.value)} className="w-32 rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15" />
                    <button type="button" disabled={childIndex === 0} onClick={() => moveChild(section, item.id, -1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-30" aria-label="Move up">↑</button>
                    <button type="button" disabled={childIndex === sortedChildren.length - 1} onClick={() => moveChild(section, item.id, 1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-30" aria-label="Move down">↓</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
      <div className="space-y-3 rounded-xl border border-dashed border-border p-3">
        <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-foreground">Custom menu groups</p><button type="button" onClick={addGroup} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold">+ Add group</button></div>
        {customGroups.map((group) => (
          <div key={group.id} className="space-y-3 rounded-xl border border-border bg-card/80 p-4">
            <div className="flex flex-wrap gap-2">
              <input aria-label="Group icon" value={group.icon || "✦"} onChange={(event) => updateGroup(group.id, (item) => ({ ...item, icon: event.target.value.slice(0, 8) }))} className="w-14 rounded border border-border bg-background px-2 py-1 text-center text-sm" />
              <input aria-label="Group name" value={group.label || ""} onChange={(event) => updateGroup(group.id, (item) => ({ ...item, label: event.target.value.slice(0, 48) }))} className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-sm" />
              <button type="button" onClick={() => update({ customMenuGroups: customGroups.filter((item) => item.id !== group.id) })} className="rounded border border-border px-2 text-xs">Remove group</button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label={`Add page to ${group.label}`} defaultValue="" onChange={(event) => { addItem(group.id, event.target.value); event.target.value = ""; }} className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/15">
                <option value="">Add an existing Admin page…</option>
                {routeItems.filter((item) => !assignedIds.has(item.id)).map((item) => <option key={item.id} value={item.id}>{item.label} — {item.path}</option>)}
              </select>
            </div>
            {(group.items || []).map((itemId) => {
              const item = routeItems.find((entry) => entry.id === itemId);
              if (!item) return null;
              return <div key={itemId} className="flex items-center gap-2 rounded-md bg-background px-3 py-2 text-xs"><span className="flex-1 text-foreground">{labels[item.id] || item.label}</span><span className="text-muted-foreground">{item.path}</span><button type="button" onClick={() => removeItem(group.id, itemId)} className="rounded border border-border px-2 py-1">Remove</button></div>;
            })}
            {!group.items?.length && <p className="text-xs text-muted-foreground">No pages added yet.</p>}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => update({ hiddenMenuIds: [], menuOrder: adminNavigation.map((item) => item.id), submenuOrder: {}, menuLabels: {}, menuIcons: {}, customMenuGroups: [] })} className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-background">Reset menu configuration</button>
    </div>
  );
}
