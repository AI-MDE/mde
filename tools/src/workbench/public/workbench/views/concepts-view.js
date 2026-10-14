// Types/Tags/Graph views (borrowed from the okf-viewer npm tool) — every spec file grouped by
// OKF concept type or frontmatter tag, and a node-link diagram of concepts + the links between
// them (rendered with cytoscape.js, vendored as a plain <script> global — no import, no
// vanilla-JS equivalent exists for the reference tool's React-only @xyflow/react + dagre stack).
import { getJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { setCurrentPath } from "../services/router.js";

let hideAppHost = () => {};
let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let applyNavSelection = () => {};
let setDocTabState = () => {};
let bindWorkbenchFileLinks = () => {};
let loadFile = () => {};

export function init(deps) {
  ({ hideAppHost, syncBrowserHistory, renderBreadcrumb, clearTracePanel, loadFileDetails, applyNavSelection, setDocTabState, bindWorkbenchFileLinks, loadFile } = deps);
}

// Shared list-item markup for Types/Tags groups: title + optional frontmatter description +
// path, matching okf-viewer's Tags/Types layout. Only ever used by these two views (confirmed
// no other app.js call site references it), so it moved here directly rather than as an
// injected dependency.
function conceptGroupItemsHtml(items) {
  return items.map((item) => `
    <li>
      <a href="#" class="types-item-link" data-workbench-file="${escapeHtml(item.path)}">
        <span class="types-item-title">${escapeHtml(item.title)}</span>
        ${item.description ? `<span class="types-item-description">${escapeHtml(item.description)}</span>` : ""}
        <span class="types-item-path">${escapeHtml(item.path)}</span>
      </a>
    </li>`).join("");
}

async function loadTypesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  const path = "__types__";
  const view = setCurrentPath(path);
  syncBrowserHistory(path, historyMode);
  document.getElementById("docTitle").textContent = "Types";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading types…</p>`;

  let data;
  try {
    data = await getJson("/api/concept-types", { signal: view.signal });
  } catch (err) {
    if (!view.isCurrent()) return;
    doc.innerHTML = `<p class="empty-state">Failed to load types: ${escapeHtml(String(err))}</p>`;
    return;
  }

  if (!view.isCurrent()) return;
  const groups = data.groups || [];
  if (!groups.length) {
    doc.innerHTML = `<p class="empty-state">No concept types found. This project may not have frontmatter \`type:\` fields or a folder-catalog.json.</p>`;
    return;
  }

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Types</h1>
        <p class="types-view-subtitle">Concepts grouped by OKF type.</p>
      </header>
      ${groups.map((g) => `
        <section class="types-group is-collapsed">
          <div class="types-group-title">
            <span class="types-group-chevron">▾</span>
            ${g.icon ? `<span class="types-group-icon">${escapeHtml(g.icon)}</span>` : ""}
            <h2>${escapeHtml(g.type)}</h2>
            <span class="types-group-count">${g.items.length}</span>
          </div>
          ${g.description ? `<p class="types-group-description">${escapeHtml(g.description)}</p>` : ""}
          <ul class="types-group-list">${conceptGroupItemsHtml(g.items)}</ul>
        </section>`).join("")}
    </div>`;
  bindWorkbenchFileLinks(doc);
  bindTypesGroupToggles(doc);
}

function bindTypesGroupToggles(doc) {
  doc.querySelectorAll(".types-group-title").forEach((title) => {
    title.addEventListener("click", () => {
      title.closest(".types-group")?.classList.toggle("is-collapsed");
    });
  });
}

// Tags view (borrowed from the okf-viewer npm tool): every spec file grouped
// by its frontmatter tags: list; files with none land under "(untagged)".
async function loadTagsView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  const path = "__tags__";
  const view = setCurrentPath(path);
  syncBrowserHistory(path, historyMode);
  document.getElementById("docTitle").textContent = "Tags";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading tags…</p>`;

  let data;
  try {
    data = await getJson("/api/concept-tags", { signal: view.signal });
  } catch (err) {
    if (!view.isCurrent()) return;
    doc.innerHTML = `<p class="empty-state">Failed to load tags: ${escapeHtml(String(err))}</p>`;
    return;
  }

  if (!view.isCurrent()) return;
  const groups = data.groups || [];
  if (!groups.length) {
    doc.innerHTML = `<p class="empty-state">No spec files found.</p>`;
    return;
  }

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Tags</h1>
        <p class="types-view-subtitle">Concepts grouped by frontmatter tags.</p>
      </header>
      ${groups.map((g) => `
        <section class="types-group is-collapsed">
          <div class="types-group-title">
            <span class="types-group-chevron">▾</span>
            <h2>${escapeHtml(g.tag)}</h2>
            <span class="types-group-count">${g.items.length}</span>
          </div>
          <ul class="types-group-list">${conceptGroupItemsHtml(g.items)}</ul>
        </section>`).join("")}
    </div>`;
  bindWorkbenchFileLinks(doc);
  bindTypesGroupToggles(doc);
}

// Node color per concept type, cycling through a small fixed palette —
// same idea as okf-viewer's KnowledgeGraph.tsx typeColors array.
const GRAPH_TYPE_COLORS = ["#007F78", "#2563eb", "#7c3aed", "#d97706", "#db2777", "#0891b2", "#dc2626"];
let _graphCy = null;

// Graph view (borrowed from the okf-viewer npm tool): a node-link diagram of
// concepts (nodes) and the markdown links between them (edges), rendered
// with cytoscape.js (vendored, vanilla — the reference tool's React-only
// @xyflow/react + dagre stack has no vanilla-JS equivalent to reuse here).
async function loadGraphView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  const path = "__graph__";
  const view = setCurrentPath(path);
  syncBrowserHistory(path, historyMode);
  document.getElementById("docTitle").textContent = "Graph";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading graph…</p>`;

  let data;
  try {
    data = await getJson("/api/concept-graph", { signal: view.signal });
  } catch (err) {
    if (!view.isCurrent()) return;
    doc.innerHTML = `<p class="empty-state">Failed to load graph: ${escapeHtml(String(err))}</p>`;
    return;
  }

  const nodes = data.nodes || [];
  const edges = data.edges || [];
  if (!nodes.length) {
    doc.innerHTML = `<p class="empty-state">No concepts found to graph.</p>`;
    return;
  }
  if (!view.isCurrent()) return;
  if (typeof cytoscape !== "function") {
    doc.innerHTML = `<p class="empty-state">Graph library failed to load (static/vendor/cytoscape.min.js).</p>`;
    return;
  }

  const types = [...new Set(nodes.map((n) => n.type))].sort();
  const typeColor = new Map(types.map((t, i) => [t, GRAPH_TYPE_COLORS[i % GRAPH_TYPE_COLORS.length]]));
  // Each type's icon (its concept type's), drawn as the node: an emoji in a small SVG image.
  const typeIcon = new Map(nodes.filter((n) => n.icon).map((n) => [n.type, n.icon]));
  const iconImage = new Map([...typeIcon].map(([t, icon]) => [t, `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><text x="32" y="36" font-size="44" text-anchor="middle" dominant-baseline="middle">${icon}</text></svg>`)}`]));
  // Types grouped by the area their files are in (the tree's top folders), in the tree's order;
  // a type found in several goes where most of its files are.
  const AREA_ORDER = ["specs", "work", "evidence", "app", "method", "docs"];
  const areaLabel = (a) => ({ specs: "Specs", work: "Work", evidence: "Evidence", app: "App", method: "Method", docs: "MDE Docs" })[a] || (a ? a[0].toUpperCase() + a.slice(1) : "Other");
  const areaOfType = new Map(types.map((t) => {
    const count = new Map();
    for (const n of nodes) if (n.type === t) { const a = String(n.path || "").replace(/^\.\//, "").split("/")[0].toLowerCase(); count.set(a, (count.get(a) || 0) + 1); }
    return [t, [...count].sort((x, y) => y[1] - x[1])[0]?.[0] || ""];
  }));
  const areas = [...new Set(areaOfType.values())].sort((x, y) => ((AREA_ORDER.indexOf(x) + 1) || 99) - ((AREA_ORDER.indexOf(y) + 1) || 99) || x.localeCompare(y));
  const chip = (t) => `<button type="button" class="graph-legend-item" data-graph-type="${escapeHtml(t)}" aria-pressed="false" title="Show ${escapeHtml(t)} (click again to hide; none chosen shows every type)">${typeIcon.has(t) ? `<span class="graph-legend-icon" style="border-color:${typeColor.get(t)}">${escapeHtml(typeIcon.get(t))}</span>` : `<span class="graph-legend-dot" style="background:${typeColor.get(t)}"></span>`}${escapeHtml(t)}</button>`;

  doc.innerHTML = `
    <div class="graph-view">
      <div class="graph-toolbar">
        <input id="graphSearch" class="graph-search" type="search" placeholder="Find a concept by title or path…">
        <button id="graphReset" type="button">Reset</button>
        <span id="graphSummary" class="graph-summary">${nodes.length} concepts · ${edges.length} links</span>
      </div>
      <div class="graph-body">
        <div id="graphCanvas" class="graph-canvas"></div>
        <aside id="graphDetail" class="graph-detail">
          <div class="graph-detail-empty">Click a node to see its details. Double-click to open it.</div>
        </aside>
      </div>
      <div class="graph-legend" role="group" aria-label="Show types">
        <span class="graph-legend-label">Show types <span class="graph-legend-hint">(none chosen: all)</span></span>
        ${areas.map((a) => `<div class="graph-legend-area">
          <button type="button" class="graph-legend-area-name" data-graph-area="${escapeHtml(a)}" title="Show or hide every ${escapeHtml(areaLabel(a))} type">${escapeHtml(areaLabel(a))}</button>
          ${types.filter((t) => areaOfType.get(t) === a).map(chip).join("")}
        </div>`).join("")}
      </div>
    </div>`;

  const elements = [
    ...nodes.map((n) => ({
      data: { id: n.id, label: n.title, type: n.type, path: n.path, description: n.description, tags: n.tags, ...(iconImage.has(n.type) ? { iconImage: iconImage.get(n.type) } : {}) },
    })),
    ...edges.map((e, i) => ({ data: { id: `e${i}`, source: e.from, target: e.to } })),
  ];

  if (_graphCy) { try { _graphCy.destroy(); } catch (_) {} _graphCy = null; }

  const style = getComputedStyle(document.documentElement);
  const cssVar = (name, fallback) => (style.getPropertyValue(name) || fallback).trim();

  view.onDispose(() => { _graphCy?.destroy(); _graphCy = null; });
  _graphCy = cytoscape({
    container: document.getElementById("graphCanvas"),
    elements,
    style: [
      {
        selector: "node",
        style: {
          "background-color": (el) => typeColor.get(el.data("type")) || GRAPH_TYPE_COLORS[0],
          "label": "data(label)",
          "color": cssVar("--text", "#222"),
          "font-size": 10,
          "text-valign": "bottom",
          "text-margin-y": 4,
          "text-wrap": "ellipsis",
          "text-max-width": "90px",
          "width": 18,
          "height": 18,
          "border-width": 2,
          "border-color": cssVar("--bg-panel", "#fff"),
        },
      },
      {
        // A type with an icon: the icon on the panel's background, ringed in the type's colour.
        selector: "node[iconImage]",
        style: {
          "background-image": "data(iconImage)",
          "background-fit": "contain",
          "background-clip": "node",
          "background-color": cssVar("--panel", "#fff"),
          "border-color": (el) => typeColor.get(el.data("type")) || GRAPH_TYPE_COLORS[0],
          "border-width": 2,
          "width": 26,
          "height": 26,
        },
      },
      {
        selector: "edge",
        style: {
          "width": 1.25,
          "line-color": cssVar("--border", "#ddd"),
          "target-arrow-color": cssVar("--border", "#ddd"),
          "target-arrow-shape": "triangle",
          "arrow-scale": 0.7,
          "curve-style": "bezier",
          "opacity": 0.6,
        },
      },
      {
        selector: "node.graph-dimmed",
        style: { "opacity": 0.15 },
      },
      {
        selector: "edge.graph-dimmed",
        style: { "opacity": 0.05 },
      },
      {
        selector: "node.graph-selected",
        style: { "border-color": cssVar("--accent", "#2563eb"), "border-width": 3 },
      },
    ],
    layout: { name: "cose", animate: false, nodeRepulsion: 8000, idealEdgeLength: 80 },
    minZoom: 0.2,
    maxZoom: 2.5,
    wheelSensitivity: 0.2,
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  function showDetail(node) {
    const detail = document.getElementById("graphDetail");
    if (!node) {
      detail.innerHTML = `<div class="graph-detail-empty">Click a node to see its details. Double-click to open it.</div>`;
      return;
    }
    const incoming = edges.filter((e) => e.to === node.id).length;
    const outgoing = edges.filter((e) => e.from === node.id).length;
    detail.innerHTML = `
      <div class="graph-detail-type" style="box-shadow: inset 3px 0 0 ${typeColor.get(node.type)}">${escapeHtml(node.type)}</div>
      <h3 class="graph-detail-title">${escapeHtml(node.title)}</h3>
      <p class="graph-detail-path">${escapeHtml(node.path)}</p>
      ${node.description ? `<p class="graph-detail-description">${escapeHtml(node.description)}</p>` : ""}
      <dl class="graph-detail-links">
        <div><dt>Links to</dt><dd>${outgoing}</dd></div>
        <div><dt>Linked from</dt><dd>${incoming}</dd></div>
      </dl>
      ${(node.tags || []).length ? `<div class="graph-detail-tags">${node.tags.map((t) => `<span class="graph-tag-chip">${escapeHtml(t)}</span>`).join("")}</div>` : ""}
      <button type="button" class="graph-open-btn" data-workbench-file="${escapeHtml(node.path)}">Open concept</button>`;
    bindWorkbenchFileLinks(detail);
    detail.querySelector(".graph-open-btn")?.addEventListener("click", () => loadFile(node.path));
  }

  // Zoom to some nodes, animated (the graph's maxZoom keeps a lone node from filling the canvas).
  function zoomTo(eles) {
    if (!eles || !eles.length) return;
    _graphCy.stop();
    _graphCy.animate({ fit: { eles, padding: 50 }, duration: 300, easing: "ease-in-out-cubic" });
  }

  _graphCy.on("tap", "node", (evt) => {
    const id = evt.target.id();
    _graphCy.nodes().removeClass("graph-selected");
    evt.target.addClass("graph-selected");
    showDetail(nodeById.get(id));
    // The node and what it links to and from, the context it is read in.
    zoomTo(evt.target.closedNeighborhood());
  });
  _graphCy.on("dbltap", "node", (evt) => {
    const node = nodeById.get(evt.target.id());
    if (node) loadFile(node.path);
  });
  _graphCy.on("tap", (evt) => {
    if (evt.target === _graphCy) {
      _graphCy.nodes().removeClass("graph-selected");
      showDetail(null);
    }
  });

  function applyFilter() {
    const query = (document.getElementById("graphSearch")?.value || "").trim().toLowerCase();
    const shown = new Set([...document.querySelectorAll('.graph-legend-item[aria-pressed="true"]')].map((b) => b.dataset.graphType));
    const active = Boolean(query || shown.size);
    const matchIds = new Set();
    for (const n of nodes) {
      if (shown.size && !shown.has(n.type)) continue;
      if (query && !`${n.title} ${n.path} ${(n.tags || []).join(" ")}`.toLowerCase().includes(query)) continue;
      matchIds.add(n.id);
    }
    _graphCy.nodes().forEach((el) => el.toggleClass("graph-dimmed", active && !matchIds.has(el.id())));
    _graphCy.edges().forEach((el) => {
      const dim = active && !(matchIds.has(el.data("source")) && matchIds.has(el.data("target")));
      el.toggleClass("graph-dimmed", dim);
    });
    const summary = document.getElementById("graphSummary");
    if (summary) {
      summary.textContent = active
        ? `${matchIds.size} of ${nodes.length} concepts match`
        : `${nodes.length} concepts · ${edges.length} links`;
    }
    // Zoom to what matches; back out to everything when nothing filters.
    zoomTo(active ? _graphCy.nodes().filter((el) => matchIds.has(el.id())) : _graphCy.nodes());
  }

  // Typing zooms once the user pauses, not on every keystroke.
  let searchTimer = null;
  document.getElementById("graphSearch")?.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(applyFilter, 250); });
  // Each type's chip toggles it: any combination of types, none meaning every type.
  for (const chip of document.querySelectorAll(".graph-legend-item[data-graph-type]")) {
    chip.addEventListener("click", () => { chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") === "true" ? "false" : "true"); applyFilter(); });
  }
  // An area's name toggles all its types: on, unless they all are, then off.
  for (const name of document.querySelectorAll(".graph-legend-area-name")) {
    name.addEventListener("click", () => {
      const chips = [...name.parentElement.querySelectorAll(".graph-legend-item[data-graph-type]")];
      const on = !chips.every((c) => c.getAttribute("aria-pressed") === "true");
      for (const c of chips) c.setAttribute("aria-pressed", String(on));
      applyFilter();
    });
  }
  document.getElementById("graphReset")?.addEventListener("click", () => {
    const searchEl = document.getElementById("graphSearch");
    if (searchEl) searchEl.value = "";
    for (const chip of document.querySelectorAll(".graph-legend-item[data-graph-type]")) chip.setAttribute("aria-pressed", "false");
    _graphCy.nodes().removeClass("graph-selected");
    showDetail(null);
    applyFilter(); // nothing filters: zooms back out to every node
  });
}

export { loadTypesView, loadTagsView, loadGraphView };
