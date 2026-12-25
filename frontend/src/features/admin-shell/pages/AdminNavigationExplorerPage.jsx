import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { adminNavigation } from "../../../config/adminNavigation";

const COL = 1120;
const STEP = 64;

function makeGraph(expanded, query, groupFilter, focusId, viewportWidth) {
  const groups = [...new Set(adminNavigation.map((item) => item.group || "Administration"))];
  const nodes = [], edges = [], visibleGroups = [];
  let y = 28;
  const nodeWidth = Math.max(440, Math.min(1480, viewportWidth - 112));
  const x = Math.max(36, (viewportWidth - nodeWidth) / 2);
  groups.forEach((group, index) => {
    if (groupFilter !== "all" && groupFilter !== group) return;
    const sections = adminNavigation.filter((item) => (item.group || "Administration") === group)
      .filter((section) => !focusId || section.id === focusId)
      .filter((section) => !query || section.label.toLowerCase().includes(query) || section.children?.some((child) => child.label.toLowerCase().includes(query)));
    if (!sections.length) return;
    const groupY = y, groupId = `group-${index}`;
    nodes.push({ id: groupId, type: "group", label: group, x, y: groupY, w: nodeWidth, h: 42 });
    visibleGroups.push({ label: group, x, y: groupY });
    y += 60;
    sections.forEach((section) => {
      const sectionMatch = query && section.label.toLowerCase().includes(query);
      const matchingChildren = (section.children || []).filter((child) => !query || sectionMatch || child.label.toLowerCase().includes(query));
      const open = expanded.has(section.id) || Boolean(query);
      const sectionX = x + 12, sectionY = y;
      const sn = { id: section.id, type: "section", label: section.label, icon: section.icon || "▦", x: sectionX, y: sectionY, w: nodeWidth - 12, h: 54, open, count: section.children?.length || 0, visibleCount: matchingChildren.length, path: section.path };
      nodes.push(sn);
      edges.push({ id: `e-${groupId}-${section.id}`, from: groupId, to: section.id, x1: x + nodeWidth / 2, y1: groupY + 42, x2: sectionX + (nodeWidth - 12) / 2, y2: sectionY });
      y += 74;
      if (open && matchingChildren.length) {
        matchingChildren.forEach((child) => {
          const childX = sectionX + 28, childY = y;
          const cn = { id: child.id, type: "child", label: child.label, icon: child.icon || "↳", x: childX, y: childY, w: nodeWidth - 56, h: 48, path: child.path, status: child.path ? "ACTIVE" : "PLANNED", sectionId: section.id };
          nodes.push(cn);
          edges.push({ id: `e-${section.id}-${child.id}`, from: section.id, to: child.id, x1: sectionX + (nodeWidth - 12) / 2, y1: sectionY + 54, x2: childX + (nodeWidth - 56) / 2, y2: childY });
          y += 62;
        });
        y += 4;
      } else {
        y += 14;
      }
    });
    y += 18;
  });
  return { nodes, edges, groups: visibleGroups, width: viewportWidth, height: Math.max(900, y + 40) };
}

export default function AdminNavigationExplorerPage() {
  const navigate = useNavigate(), location = useLocation(), drag = useRef(null);
  const [viewportWidth, setViewportWidth] = useState(() => typeof window === "undefined" ? 1280 : Math.max(440, window.innerWidth - 360));
  useEffect(() => {
    const updateWidth = () => setViewportWidth(Math.max(440, window.innerWidth - 360));
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [expanded, setExpanded] = useState(() => new Set(adminNavigation.filter((item) => item.children?.length).map((item) => item.id)));
  const [zoom, setZoom] = useState(1), [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedNode, setSelectedNode] = useState("");
  const [focusId, setFocusId] = useState("");
  const [pipelineExpanded, setPipelineExpanded] = useState(() => {
    const current = adminNavigation.find((section) => section.path === location.pathname || section.children?.some((item) => item.path === location.pathname));
    return current ? [current.id] : [];
  });
  const groups = useMemo(() => [...new Set(adminNavigation.map((item) => item.group || "Administration"))], []);
  const graph = useMemo(() => makeGraph(expanded, search.trim().toLowerCase(), groupFilter, focusId, viewportWidth), [expanded, search, groupFilter, focusId, viewportWidth]);
  const active = useMemo(() => {
    for (const section of adminNavigation) {
      if (section.path === location.pathname) return { group: section.group, section: section.label, page: section.label };
      const child = section.children?.find((item) => item.path === location.pathname);
      if (child) return { group: section.group, section: section.label, page: child.label };
    }
    return null;
  }, [location.pathname]);

  useEffect(() => {
    const current = adminNavigation.find((section) => section.path === location.pathname || section.children?.some((item) => item.path === location.pathname));
    if (current) setPipelineExpanded((items) => items.includes(current.id) ? items : [...items, current.id]);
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
  function reset() { setZoom(1); setPan({ x: 0, y: 0 }); setGroupFilter("all"); setSearch(""); setFocusId(""); }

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

    <section className="flex min-h-0 flex-1 gap-3 overflow-hidden rounded-2xl">
      <aside className="flex w-60 shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm xl:w-72">
        <style>{`
          @keyframes pipelineTreeReveal {
            from { opacity: 0; transform: translateY(-5px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .pipeline-tree-reveal { animation: pipelineTreeReveal .24s ease-out both; }
          @media (prefers-reduced-motion: reduce) {
            .pipeline-tree-reveal { animation: none; }
          }
        `}</style>
        <div className="admin-sidebar-header relative flex items-center gap-3 overflow-hidden border-b border-border px-4 py-4">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-emerald-700/10 via-transparent to-transparent" />
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/20 to-slate-900 text-emerald-300 shadow-sm">⌘</div>
          <div className="min-w-0 flex-1 leading-tight">
            <h3 className="truncate text-sm font-bold tracking-tight text-foreground">Pipeline</h3>
            <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">Navigation tree</p>
          </div>
          <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,.8)] motion-safe:animate-pulse" />
        </div>
        <nav aria-label="Pipeline navigation" className="admin-sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          <button type="button" onClick={() => { setGroupFilter("all"); setFocusId(""); setPan({ x: 0, y: 0 }); }} className={`group relative mb-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 ${groupFilter === "all" ? "is-active bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-emerald-700/10 hover:text-emerald-800 dark:hover:text-emerald-300"}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700/10 text-lg">✦</span>
            <span className="flex-1 truncate text-left">All navigation</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">{adminNavigation.length}</span>
          </button>
          {groups.map((group) => {
            const groupSections = adminNavigation.filter((section) => (section.group || "Administration") === group);
            return (
              <div key={group}>
                <div className="flex items-center gap-3 px-2 pb-1 pt-5 first:pt-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/65">{group}</p>
                  <div className="h-px flex-1 bg-border/70" />
                </div>
                {groupSections.map((section) => {
                  const sectionExpanded = pipelineExpanded.includes(section.id);
                  const sectionActive = section.children?.some((item) => item.path === location.pathname) || section.path === location.pathname;
                  const sectionSelected = selectedSection === section.id || sectionActive;
                  return (
                    <section key={section.id} className="space-y-0.5">
                      {section.path ? (
                        <button type="button" onClick={() => { setGroupFilter(group); setFocusId(""); clickNode({ ...section, type: "section" }); }} className={`admin-nav-link group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ${sectionActive ? "is-active bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-emerald-700/10 hover:text-emerald-800 dark:hover:text-emerald-300"}`}>
                          <span className="admin-active-indicator" aria-hidden="true" />
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/60 text-lg transition-transform duration-200 group-hover:scale-110">{section.icon || "▦"}</span>
                          <span className="min-w-0 flex-1 truncate">{section.label}</span>
                        </button>
                      ) : (
                        <>
                          <button type="button" aria-expanded={sectionExpanded} onClick={() => { setGroupFilter(group); setFocusId(""); setSelectedSection(section.id); setSelectedNode(section.id); setPipelineExpanded((current) => current.includes(section.id) ? current.filter((id) => id !== section.id) : [...current, section.id]); setExpanded((current) => { const next = new Set(current); next.has(section.id) ? next.delete(section.id) : next.add(section.id); return next; }); }} className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200 ${sectionSelected ? "bg-emerald-700/10 text-emerald-800 dark:text-emerald-300" : "text-foreground hover:bg-background"}`}>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/60 text-lg transition-transform duration-200 group-hover:scale-110">{section.icon || "▦"}</span>
                            <span className="min-w-0 flex-1 truncate">{section.label}</span>
                            <span className={`text-xs transition-transform duration-300 ${sectionExpanded ? "rotate-90" : ""}`}>›</span>
                          </button>
                          {sectionExpanded && (
                            <div className="pipeline-tree-reveal ml-5 space-y-0.5 border-l border-border/70 pl-3">
                              {(section.children || []).map((item) => {
                                const itemActive = item.path === location.pathname;
                                const planned = !item.path;
                                return planned ? (
                                  <div key={item.id} aria-disabled="true" title="Planned for a future development phase" className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground/60">
                                    <span className="truncate">{item.label}</span>
                                    <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Soon</span>
                                  </div>
                                ) : (
                                  <button key={item.id} type="button" onClick={() => { setGroupFilter(group); setFocusId(""); clickNode({ ...item, type: "child", sectionId: section.id, status: "ACTIVE" }); }} className={`group/sub relative flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-all duration-150 ${itemActive ? "bg-emerald-700/10 font-semibold text-emerald-800 dark:text-emerald-300" : "text-muted-foreground hover:translate-x-0.5 hover:bg-background hover:text-foreground"}`}>
                                    {item.icon ? <span className="text-sm opacity-80" aria-hidden="true">{item.icon}</span> : <span className="h-1 w-1 rounded-full bg-current opacity-40" aria-hidden="true" />}
                                    <span className="truncate">{item.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="border-t border-border px-4 py-3 text-[10px] text-muted-foreground">Tree navigation · Animated branches</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card/90 px-3 py-2.5 sm:px-4">
        <div className="min-w-0 text-xs text-muted-foreground">{active ? <span className="flex flex-wrap gap-1.5"><span>Admin</span><span>/</span><span>{active.group}</span><span>/</span><span>{active.section}</span><span>/</span><strong className="text-foreground">{active.page}</strong></span> : "Admin / Navigation overview"}{focusId && <span className="ml-2 font-semibold text-emerald-700">Focus mode</span>}</div>
        <div className="flex items-center gap-1.5"><button type="button" onClick={() => zoomBy(-0.08)} aria-label="Zoom out" className="h-8 w-8 rounded-lg border border-border font-bold">−</button><span className="w-12 text-center text-xs font-semibold tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => zoomBy(0.08)} aria-label="Zoom in" className="h-8 w-8 rounded-lg border border-border font-bold">+</button><button type="button" onClick={reset} className="ml-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold">Reset view</button></div>
      </div>
      <div className="relative min-h-0 flex-1 cursor-grab overflow-auto bg-[radial-gradient(circle,hsl(var(--border))_1px,transparent_1px)] [background-size:22px_22px] active:cursor-grabbing" onPointerDown={beginPan} onPointerMove={movePan} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <div className="absolute left-0 top-0 origin-top-left will-change-transform" style={{ width: graph.width, height: graph.height, transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom})` }}>
          <svg className="pointer-events-none absolute inset-0 overflow-visible" width={graph.width} height={graph.height} aria-hidden="true"><defs><linearGradient id="pipeline-rail-gradient" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#64748b" stopOpacity=".42"/><stop offset="48%" stopColor="#10b981" stopOpacity=".9"/><stop offset="100%" stopColor="#64748b" stopOpacity=".48"/></linearGradient><filter id="pipeline-rail-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>{graph.edges.map((edge) => { const midY = edge.y1 + (edge.y2 - edge.y1) / 2; const d = `M ${edge.x1} ${edge.y1} V ${midY} H ${edge.x2} V ${edge.y2}`; const emphasized = selectedNode === edge.from || selectedNode === edge.to; return <g key={edge.id} className="transition-opacity duration-300" opacity={selectedNode && !emphasized ? 0.38 : 1}><path d={d} fill="none" stroke="#020617" strokeOpacity=".18" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2)"/><path d={d} fill="none" stroke="url(#pipeline-rail-gradient)" strokeOpacity={emphasized ? "1" : ".78"} strokeWidth={emphasized ? "4.5" : "3.5"} strokeLinecap="round" strokeLinejoin="round" filter={emphasized ? "url(#pipeline-rail-glow)" : undefined}/><path className="pipeline-flow-line" d={d} fill="none" stroke="#d1fae5" strokeOpacity={emphasized ? ".9" : ".52"} strokeWidth="1.6" strokeDasharray="3 15" strokeLinecap="round" strokeLinejoin="round"/><circle cx={edge.x2} cy={edge.y2} r={emphasized ? "7" : "5.5"} fill="#064e3b" fillOpacity=".2"/><circle cx={edge.x2} cy={edge.y2} r={emphasized ? "4.5" : "3.5"} fill="#10b981" stroke="#d1fae5" strokeWidth="1.2"/><circle cx={edge.x1} cy={edge.y1} r="3.5" fill="#64748b" stroke="#e2e8f0" strokeWidth="1"/></g>; })}</svg>
          {graph.nodes.map((node, nodeIndex) => {
            const planned = node.type === "child" && node.status === "PLANNED";
            const current = node.path === location.pathname;
            const selected = selectedNode === node.id;
            return <button key={node.id} type="button" disabled={planned} onClick={() => clickNode(node)} title={planned ? "Planned for a future development phase" : node.path || node.label}
              className={`group absolute isolate flex items-center gap-3 overflow-hidden rounded-xl border px-3 text-left shadow-[0_12px_24px_-16px_rgba(2,6,23,0.72),inset_0_1px_0_rgba(255,255,255,0.32)] transform-gpu motion-safe:animate-[nav-node-float_7s_ease-in-out_infinite] [transform-style:preserve-3d] [backface-visibility:hidden] [transform:perspective(1000px)_rotateX(0deg)_rotateY(0deg)_translateZ(0)] transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none ${planned ? "cursor-not-allowed border-border/70 bg-card/60 text-muted-foreground/60 opacity-75" : "hover:-translate-y-1 hover:shadow-[0_24px_42px_-16px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.5)] hover:[transform:perspective(1400px)_rotateX(5deg)_rotateY(-1.5deg)_translateY(-7px)_translateZ(22px)] active:translate-y-0 active:scale-[0.99] active:[transform:perspective(1400px)_translateZ(2px)]"} ${node.type === "group" ? "border-transparent bg-transparent text-muted-foreground shadow-none hover:bg-emerald-700/5 hover:text-emerald-700 dark:hover:text-emerald-300" : node.type === "section" ? "border-border/70 bg-gradient-to-br from-card via-card to-emerald-950/[0.06] text-foreground hover:border-emerald-500 hover:bg-emerald-700/5" : planned ? "" : "border-border/50 bg-gradient-to-br from-card/95 to-muted/70 text-muted-foreground hover:border-emerald-500/50 hover:bg-emerald-700/5 hover:text-foreground"} ${current || selected ? "z-10 border-emerald-500 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_16px_36px_-16px_rgba(16,185,129,0.8)] ring-2 ring-emerald-500/80 ring-offset-2 ring-offset-background" : ""}`}
              style={{ left: node.x, top: node.y, width: node.w, height: node.h, animationDelay: `${nodeIndex * 38}ms` }}>
              <span className={`relative z-10 flex shrink-0 items-center justify-center text-base font-bold shadow-inner transition-all duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:rotate-3 motion-reduce:transform-none ${node.type === "group" ? "h-7 w-7 rounded-md bg-emerald-700/10 text-emerald-700 dark:text-emerald-300" : node.type === "section" ? "h-8 w-8 rounded-lg bg-background/60 text-emerald-700 dark:text-emerald-300" : "h-6 w-6 rounded-md bg-background/60 text-muted-foreground"}` }>{node.type === "group" ? "▤" : node.type === "section" ? node.icon : planned ? "·" : "↗"}</span>
              <span className="relative z-10 min-w-0 flex-1">
                <span className={`block truncate ${node.type === "group" ? "text-[10px] font-bold uppercase tracking-[0.16em]" : node.type === "section" ? "text-sm font-semibold" : "text-[13px] font-medium"}`}>{node.label}</span>
              </span>
              {node.type === "group" && <span className="relative z-10 text-[9px] font-semibold uppercase tracking-wider opacity-60">Group</span>}
            </button>;
          })}
        </div>
        <div className="absolute bottom-3 left-3 rounded-lg border border-border bg-card/90 px-3 py-2 text-[10px] text-muted-foreground shadow-sm backdrop-blur">{graph.nodes.filter((n) => n.type === "section").length} sections · {graph.nodes.filter((n) => n.type === "child").length} pages shown</div>
        <div className="absolute bottom-3 right-3 max-h-36 w-56 overflow-auto rounded-xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur"><p className="mb-1.5 px-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Navigation minimap</p><div className="grid grid-cols-2 gap-1">{groups.map((group) => <button key={group} type="button" onClick={() => { const target = graph.groups.find((item) => item.label === group); if (target) { setGroupFilter(group); setFocusId(""); setPan({ x: -target.x * zoom + 40, y: -target.y * zoom + 60 }); } }} className={`truncate rounded-md px-2 py-1.5 text-left text-[9px] font-semibold ${groupFilter === group ? "bg-emerald-700 text-white" : "bg-background text-muted-foreground hover:bg-emerald-700/10"}`}>{group}</button>)}</div></div>
      </div>
      </div>
    </section>

  </div>;
}
