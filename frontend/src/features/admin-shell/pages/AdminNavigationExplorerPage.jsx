import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { adminNavigation } from "../../../config/adminNavigation";

const COL = 1120;
const STEP = 64;

function makeGraph(expanded, query, groupFilter, focusId) {
  const groups = [...new Set(adminNavigation.map((item) => item.group || "Administration"))];
  const nodes = [], edges = [], visibleGroups = [];
  let y = 28;
  groups.forEach((group, index) => {
    if (groupFilter !== "all" && groupFilter !== group) return;
    const sections = adminNavigation.filter((item) => (item.group || "Administration") === group)
      .filter((section) => !focusId || section.id === focusId)
      .filter((section) => !query || section.label.toLowerCase().includes(query) || section.children?.some((child) => child.label.toLowerCase().includes(query)));
    if (!sections.length) return;
    const x = 64, groupY = y, groupId = `group-${index}`;
    nodes.push({ id: groupId, type: "group", label: group, x, y: groupY, w: 560, h: 72 });
    visibleGroups.push({ label: group, x, y: groupY });
    y += 100;
    sections.forEach((section) => {
      const sectionMatch = query && section.label.toLowerCase().includes(query);
      const matchingChildren = (section.children || []).filter((child) => !query || sectionMatch || child.label.toLowerCase().includes(query));
      const children = matchingChildren.slice(0, 1);
      const open = expanded.has(section.id) || Boolean(query);
      const sectionX = x + 64, sectionY = y;
      const sn = { id: section.id, type: "section", label: section.label, icon: section.icon || "▦", x: sectionX, y: sectionY, w: 1420, h: 82, open, count: section.children?.length || 0, visibleCount: children.length, path: section.path };
      nodes.push(sn);
      edges.push({ id: `e-${groupId}-${section.id}`, x1: x + 280, y1: groupY + 72, x2: sectionX + 710, y2: sectionY });
      y += 98;
      if (open && children.length) {
        const child = children[0];
        const childX = sectionX + 72, childY = y;
        const cn = { id: child.id, type: "child", label: child.label, icon: child.icon || "↳", x: childX, y: childY, w: 1320, h: 72, path: child.path, status: child.path ? "ACTIVE" : "PLANNED", sectionId: section.id };
        nodes.push(cn);
        edges.push({ id: `e-${section.id}-${child.id}`, x1: sectionX + 710, y1: sectionY + 82, x2: childX + 660, y2: childY });
        y += 94;
      } else {
        y += 14;
      }
    });
    y += 18;
  });
  return { nodes, edges, groups: visibleGroups, width: 1600, height: Math.max(900, y + 40) };
}

export default function AdminNavigationExplorerPage() {
  const navigate = useNavigate(), location = useLocation(), drag = useRef(null);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [expanded, setExpanded] = useState(() => new Set(adminNavigation.filter((item) => item.children?.length).map((item) => item.id)));
  const [zoom, setZoom] = useState(0.85), [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedNode, setSelectedNode] = useState("");
  const [focusId, setFocusId] = useState("");
  const groups = useMemo(() => [...new Set(adminNavigation.map((item) => item.group || "Administration"))], []);
  const graph = useMemo(() => makeGraph(expanded, search.trim().toLowerCase(), groupFilter, focusId), [expanded, search, groupFilter, focusId]);
  const active = useMemo(() => {
    for (const section of adminNavigation) {
      if (section.path === location.pathname) return { group: section.group, section: section.label, page: section.label };
      const child = section.children?.find((item) => item.path === location.pathname);
      if (child) return { group: section.group, section: section.label, page: child.label };
    }
    return null;
  }, [location.pathname]);

  function clickNode(node) {
    setSelectedNode(node.id);
    if (node.type === "group") { setGroupFilter(node.label); setFocusId(""); return; }
    if (node.type === "section") {
      setSelectedSection(node.id);
      if (node.path) navigate(node.path);
      else setExpanded((current) => { const next = new Set(current); next.has(node.id) ? next.delete(node.id) : next.add(node.id); return next; });
      return;
    }
    setSelectedSection(node.sectionId);
    if (node.path) navigate(node.path);
  }
  function beginPan(event) {
    if (event.button !== 0 || event.target.closest("button,input,select")) return;
    drag.current = { x: event.clientX - pan.x, y: event.clientY - pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function movePan(event) { if (drag.current) setPan({ x: event.clientX - drag.current.x, y: event.clientY - drag.current.y }); }
  function zoomBy(delta) { setZoom((value) => Math.min(1.2, Math.max(0.38, Number((value + delta).toFixed(2))))); }
  function focusSelected() {
    if (!selectedSection) return;
    setFocusId(selectedSection); setGroupFilter("all"); setSearch("");
    setExpanded((current) => new Set([...current, selectedSection])); setPan({ x: 0, y: 0 });
  }
  function reset() { setZoom(0.85); setPan({ x: 0, y: 0 }); setGroupFilter("all"); setSearch(""); setFocusId(""); }

  return <div className="fixed inset-0 z-[100] flex flex-col gap-3 overflow-hidden bg-background p-3 sm:gap-4 sm:p-4">
    <section className="flex shrink-0 flex-col gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4 lg:flex-row lg:items-center lg:justify-between">
      <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400"><span className="h-2 w-2 rounded-full bg-emerald-500"/>Admin architecture explorer</p>
        <h2 className="mt-1 text-xl font-bold text-foreground sm:text-2xl">Navigation Tree & Graph</h2>
        <p className="mt-1 text-sm text-muted-foreground">Explore Admin sections, expand their pages and navigate directly to active routes.</p>
      </div>
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold"><span className="rounded-full border border-emerald-600/30 bg-emerald-600/10 px-3 py-1.5 text-emerald-700 dark:text-emerald-300">Active route</span><span className="rounded-full border border-border px-3 py-1.5 text-muted-foreground">Planned page</span><span className="rounded-full border border-border px-3 py-1.5 text-muted-foreground">Drag to pan</span></div>
    </section>

    <section className="flex shrink-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm lg:flex-row lg:items-center">
      <label className="relative min-w-0 flex-1"><span className="sr-only">Search navigation</span><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">⌕</span>
        <input value={search} onChange={(event) => { setSearch(event.target.value); setFocusId(""); }} placeholder="Search Admin pages and sections..." className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"/>
      </label>
      <select aria-label="Filter navigation group" value={groupFilter} onChange={(event) => { setGroupFilter(event.target.value); setFocusId(""); }} className="h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground sm:min-w-52"><option value="all">All Admin areas</option>{groups.map((group) => <option key={group} value={group}>{group}</option>)}</select>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setExpanded(new Set(adminNavigation.map((item) => item.id)))} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-background">Expand all</button>
        <button type="button" onClick={() => setExpanded(new Set())} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-background">Collapse all</button>
        <button type="button" disabled={!selectedSection} onClick={focusSelected} className="rounded-lg border border-emerald-700/30 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-700/10 disabled:opacity-40 dark:text-emerald-300">Focus selected</button>
      </div>
    </section>

    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card/90 px-3 py-2.5 sm:px-4">
        <div className="min-w-0 text-xs text-muted-foreground">{active ? <span className="flex flex-wrap gap-1.5"><span>Admin</span><span>/</span><span>{active.group}</span><span>/</span><span>{active.section}</span><span>/</span><strong className="text-foreground">{active.page}</strong></span> : "Admin / Navigation overview"}{focusId && <span className="ml-2 font-semibold text-emerald-700">Focus mode</span>}</div>
        <div className="flex items-center gap-1.5"><button type="button" onClick={() => zoomBy(-0.08)} aria-label="Zoom out" className="h-8 w-8 rounded-lg border border-border font-bold">−</button><span className="w-12 text-center text-xs font-semibold tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => zoomBy(0.08)} aria-label="Zoom in" className="h-8 w-8 rounded-lg border border-border font-bold">+</button><button type="button" onClick={reset} className="ml-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold">Reset view</button></div>
      </div>
      <div className="relative min-h-0 flex-1 cursor-grab overflow-auto bg-[radial-gradient(circle,hsl(var(--border))_1px,transparent_1px)] [background-size:22px_22px] active:cursor-grabbing" onPointerDown={beginPan} onPointerMove={movePan} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <div className="absolute left-0 top-0 origin-top-left will-change-transform" style={{ width: graph.width, height: graph.height, transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom})` }}>
          <svg className="pointer-events-none absolute inset-0 overflow-visible" width={graph.width} height={graph.height} aria-hidden="true">{graph.edges.map((edge) => { const midY = edge.y1 + (edge.y2 - edge.y1) / 2; return <g key={edge.id}><path d={`M ${edge.x1} ${edge.y1} V ${midY} H ${edge.x2} V ${edge.y2}`} fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx={edge.x2} cy={edge.y2} r="3.5" fill="#10b981" fillOpacity=".85"/><circle cx={edge.x1} cy={edge.y1} r="2.5" fill="currentColor" fillOpacity=".35"/></g>; })}</svg>
          {graph.nodes.map((node) => {
            const planned = node.type === "child" && node.status === "PLANNED";
            const current = node.path === location.pathname;
            const selected = selectedNode === node.id;
            return <button key={node.id} type="button" disabled={planned} onClick={() => clickNode(node)} title={planned ? "Planned for a future development phase" : node.path || node.label}
              className={`group absolute isolate flex items-center gap-3 overflow-hidden rounded-2xl border px-3 text-left shadow-[0_5px_14px_-8px_rgba(15,23,42,0.45)] transform-gpu [transform-style:preserve-3d] [backface-visibility:hidden] [transform:perspective(1000px)_rotateX(0deg)_rotateY(0deg)_translateZ(0)] transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none ${planned ? "cursor-not-allowed border-border/70 bg-card/60 text-muted-foreground/60 opacity-75" : "hover:-translate-y-1 hover:shadow-[0_18px_35px_-18px_rgba(16,185,129,0.65)] hover:[transform:perspective(1000px)_rotateX(3deg)_rotateY(-2deg)_translateY(-5px)_translateZ(10px)] active:translate-y-0 active:scale-[0.99]"} ${node.type === "group" ? "border-slate-700 bg-gradient-to-br from-slate-800 via-slate-900 to-black text-white hover:border-emerald-400/70" : node.type === "section" ? "border-emerald-700/30 bg-gradient-to-br from-emerald-500/15 via-card to-card text-foreground hover:border-emerald-500" : planned ? "" : "border-border bg-gradient-to-br from-card via-card to-emerald-500/[0.04] text-foreground hover:border-emerald-500 hover:bg-emerald-700/5"} ${current || selected ? "z-10 border-emerald-500 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_16px_36px_-16px_rgba(16,185,129,0.8)] ring-2 ring-emerald-500/80 ring-offset-2 ring-offset-background" : ""}`}
              style={{ left: node.x, top: node.y, width: node.w, height: node.h }}>
              <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold shadow-inner transition-all duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:rotate-3 motion-reduce:transform-none ${node.type === "group" ? "bg-white/10 text-emerald-300 ring-1 ring-white/10" : node.type === "section" ? "bg-emerald-700/10 text-emerald-700 ring-1 ring-emerald-600/10 dark:text-emerald-300" : "bg-background text-muted-foreground ring-1 ring-border"}` }>{node.type === "group" ? "▤" : node.type === "section" ? node.icon : planned ? "·" : "↗"}</span>
              <span className="relative z-10 min-w-0 flex-1">
                <span className={`block truncate ${node.type === "section" ? "text-sm font-bold" : "text-[13px] font-medium"}`}>{node.label}</span>
                {node.type === "section" ? (
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {node.visibleCount} of {node.count} pages shown <span className="px-1">·</span>{node.open ? "Expanded" : "Collapsed"}
                  </span>
                ) : null}
                {node.type === "child" ? (
                  <span className={`mt-1 block text-[10px] font-semibold uppercase tracking-wider ${planned ? "text-muted-foreground/60" : "text-emerald-700 dark:text-emerald-400"}`}>
                    {planned ? "Coming soon" : "Open page"}
                  </span>
                ) : null}
              </span>
              {node.type === "group" && <span className="relative z-10 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300 transition-colors group-hover:bg-emerald-300/20">Group</span>}
            </button>;
          })}
        </div>
        <div className="absolute bottom-3 left-3 rounded-lg border border-border bg-card/90 px-3 py-2 text-[10px] text-muted-foreground shadow-sm backdrop-blur">{graph.nodes.filter((n) => n.type === "section").length} sections · {graph.nodes.filter((n) => n.type === "child").length} pages shown</div>
        <div className="absolute bottom-3 right-3 max-h-36 w-56 overflow-auto rounded-xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur"><p className="mb-1.5 px-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Navigation minimap</p><div className="grid grid-cols-2 gap-1">{groups.map((group) => <button key={group} type="button" onClick={() => { const target = graph.groups.find((item) => item.label === group); if (target) { setGroupFilter(group); setFocusId(""); setPan({ x: -target.x * zoom + 40, y: -target.y * zoom + 60 }); } }} className={`truncate rounded-md px-2 py-1.5 text-left text-[9px] font-semibold ${groupFilter === group ? "bg-emerald-700 text-white" : "bg-background text-muted-foreground hover:bg-emerald-700/10"}`}>{group}</button>)}</div></div>
      </div>
    </section>

  </div>;
}
