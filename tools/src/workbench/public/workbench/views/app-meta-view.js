// The running application, as it describes itself (the App view's {{appmeta}} block; specs/design/workbench/
// running-app.md): its server, its APIs, its meta model, and its pages, read through /api/app-meta (AppMetaService).
// The server renders only the container; this module fills every container in the document.
//   Server      the address, the runtime and its version, the model, persistence, authentication, health
//   APIs        the application's operations (OpenAPI), by entity, with who may call each; the runtime's own
//   Meta model  the parts /meta lists with their schemas; the entities
//   Pages       every page it draws; for one: its data map (drawn), its panels, its APIs, its data
import { getJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

const esc = (v) => escapeHtml(String(v ?? ""));
const TABS = [["server", "Server"], ["apis", "APIs"], ["meta", "Meta model"], ["pages", "Pages"]];
const PAGE_TABS = [["map", "Data map"], ["panels", "Panels"], ["apis", "APIs"], ["data", "Data"]];
const RUNTIME_ENDPOINTS = [
  ["GET", "/health", "Whether the server is up: the application, persistence, authentication"],
  ["GET", "/meta", "The meta model: the parts the application describes, each with its runtime schema"],
  ["GET", "/meta/ui/catalog", "The page catalog: every page, what it performs, and for whom"],
  ["PUT", "/meta/ui/layouts/{page}", "The page designer: a page's layout saved for everyone (DELETE: back to the original)"],
  ["GET", "/model", "The model the runtime runs, as the pages read it"],
  ["GET", "/auth/me", "Who is calling, and their roles"],
  ["GET", "/api/__mde/operations", "Every operation, for mde probe"],
];
const ACTION = { create: "create", update: "update", delete: "remove" };

// What is shown, kept across refreshes: the tab, the page, the page's tab, the JSON open, the search.
const state = { tab: "server", page: null, pageTab: "map", raw: null, find: "", list: null, panel: null };
const cache = { health: null, meta: null, api: null, model: null, pages: null, data: {} };

export function init() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  new MutationObserver(() => {
    const block = doc.querySelector("[data-app-meta]:not([data-app-meta-ready])");
    if (block) { block.dataset.appMetaReady = "1"; load(); }
  }).observe(doc, { childList: true, subtree: true });
  doc.addEventListener("click", onClick);
  doc.addEventListener("input", onInput);
  doc.addEventListener("change", onInput);
}

const blocks = () => [...document.querySelectorAll("[data-app-meta]")];
const read = (path) => getJson(`/api/app-meta${path}`);

async function load(force = false) {
  if (!blocks().length) return;
  if (force) { Object.assign(cache, { health: null, meta: null, api: null, model: null, pages: null, data: {} }); }
  try {
    [cache.health, cache.meta] = await Promise.all([cache.health && !force ? cache.health : read("/health"), cache.meta ?? read("/meta")]);
  } catch (error) { return paint(`<p class="appstatus-error">Could not reach the Workbench's reader: ${esc(error.message)}</p>`); }
  if (!cache.health.running) return paint(notRunning(cache.health));
  if (state.tab === "apis" && !cache.api) cache.api = await read("/meta/api");
  if ((state.tab === "meta" || state.tab === "pages") && !cache.model) cache.model = await read("/model");
  if (state.tab === "pages" && !cache.pages) cache.pages = await read("/pages");
  render();
}

function notRunning(h) {
  return `<p class="appmeta-down"><span class="appmeta-dot down"></span> Not running at <code>${esc(h.url)}</code>. Start it above. <button type="button" class="appstatus-link" data-meta-refresh>Check again</button></p>`;
}

function paint(html) { for (const b of blocks()) b.innerHTML = html; }

function render() {
  const tabs = `<div class="appmeta-tabs" role="tablist">${TABS.map(([t, l]) => `<button type="button" role="tab" aria-selected="${state.tab === t}" class="${state.tab === t ? "chosen" : ""}" data-meta-tab="${t}">${l}</button>`).join("")}
    <span class="appmeta-spacer"></span><button type="button" class="appstatus-link" data-meta-refresh title="Read the application again">Refresh</button></div>`;
  const body = { server, apis, meta: metaModel, pages }[state.tab]();
  // an answer read as it is: drawn by the Workbench's JSON viewer (the server's json-view), its source folded below
  const raw = state.raw ? `<div class="appmeta-json"><div class="appmeta-json-head"><code>${esc(state.raw.path)}</code><button type="button" class="appstatus-link" data-meta-raw-close>Close</button></div>${state.raw.html ?? `<p class="appstatus-muted">${esc(state.raw.text ?? "")}</p>`}</div>` : "";
  // keep the search box's focus and caret across the repaint
  const active = document.activeElement?.dataset?.metaFind !== undefined ? { at: document.activeElement.selectionStart } : null;
  paint(tabs + body + raw);
  if (active) { const input = document.querySelector("[data-meta-find]"); input?.focus(); input?.setSelectionRange(active.at, active.at); }
}

const rawLink = (path, label = "JSON") => `<button type="button" class="appstatus-link" data-meta-raw="${esc(path)}">${label}</button>`;
const method = (m) => `<span class="appmeta-method ${esc(m.toLowerCase())}">${esc(m)}</span>`;

// ---- Server -------------------------------------------------------------------------------------------------------

function server() {
  const h = cache.health, b = h.body ?? {}, m = cache.meta?.body ?? {};
  const healthy = h.status === 200 && b.status === "healthy";
  const rows = [
    ["Server", `<a href="${esc(h.url)}" target="_blank" rel="noreferrer">${esc(h.url)}</a>`],
    ["Application", esc(b.application ?? m.application)],
    ["Runtime", m.runtime ? esc(`${m.runtime.package} ${m.runtime.version}`) : ""],
    ["Model", b.source ? esc(`${b.source}, ${b.entities} entities`) : ""],
    ["Persistence", esc(b.persistence)],
    ["Authentication", esc(b.auth)],
    ["Page designer", m.design ? "on: anyone signed in may design a page" : "off"],
    ["Super-user role", m.superUserRole ? `<code>${esc(m.superUserRole)}</code>` : "none"],
    ["Project folder", `<code>${esc(b.project)}</code>`],
  ].filter(([, v]) => v);
  return `<p class="appmeta-health"><span class="appmeta-dot ${healthy ? "up" : "down"}"></span> ${healthy ? "Healthy" : `Not healthy (${esc(h.status)})`} · answered in ${esc(h.ms)} ms ${rawLink("/health")}</p>
    <dl class="appmeta-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
}

// ---- APIs ---------------------------------------------------------------------------------------------------------

function operationsOf(api) {
  return Object.entries(api?.paths ?? {}).flatMap(([p, item]) => Object.entries(item)
    .filter(([m]) => ["get", "post", "put", "patch", "delete"].includes(m))
    .map(([m, o]) => ({ method: m.toUpperCase(), path: p, id: o.operationId, summary: o.summary, tag: o.tags?.[0] ?? "", roles: o["x-mde-roles"] ?? [], rules: o["x-mde-rules"] ?? [] })));
}
const who = (roles) => (roles.includes("*") ? "everyone" : roles.join(", ") || "no one");

function apis() {
  const api = cache.api?.body;
  if (!api) return `<p class="appstatus-muted">Reading the API…</p>`;
  const ops = operationsOf(api), f = state.find.trim().toLowerCase();
  const hit = (o) => !f || [o.method, o.path, o.id, o.summary, o.tag, ...o.roles].some((x) => String(x ?? "").toLowerCase().includes(f));
  const byTag = Object.entries(ops.filter(hit).reduce((a, o) => ((a[o.tag] ??= []).push(o), a), {}));
  return `<p class="appmeta-note">${esc(api.info?.title)} ${esc(api.info?.version)}: <b>${ops.length}</b> operations, OpenAPI ${esc(api.openapi)}, generated from the model. ${rawLink("/meta/api")}</p>
    <input type="search" class="appmeta-find" data-meta-find placeholder="Find an operation, a path, an entity or a role" value="${esc(state.find)}">
    ${byTag.map(([tag, list]) => `<details ${f || byTag.length < 4 ? "open" : ""}><summary><b>${esc(tag || "Other")}</b> <span class="appstatus-muted">${list.length}</span></summary>
      <table class="appstatus-table appmeta-table"><thead><tr><th>Method</th><th>Path</th><th>What it does</th><th>Who may call it</th><th>Rules</th></tr></thead>
      <tbody>${list.map((o) => `<tr><td>${method(o.method)}</td><td><code>${esc(o.path)}</code></td><td>${esc(o.summary)}</td><td>${esc(who(o.roles))}</td><td>${esc(o.rules.join(", "))}</td></tr>`).join("")}</tbody></table></details>`).join("")}
    <h4>The runtime's own</h4>
    <table class="appstatus-table appmeta-table"><thead><tr><th>Method</th><th>Path</th><th>What it answers</th></tr></thead>
    <tbody>${RUNTIME_ENDPOINTS.filter(([m, p, a]) => !f || `${m} ${p} ${a}`.toLowerCase().includes(f)).map(([m, p, a]) => `<tr><td>${method(m)}</td><td><code>${esc(p)}</code></td><td>${esc(a)}</td></tr>`).join("")}</tbody></table>`;
}

// ---- Meta model ---------------------------------------------------------------------------------------------------

function metaModel() {
  const m = cache.meta?.body ?? {}, model = cache.model?.body ?? {};
  const entities = Object.entries(model);
  const states = (e) => (e.states?.values ?? []).join(", ");
  const rels = (e) => Object.entries(e.relationships ?? {}).map(([n, r]) => `<span class="appmeta-chip ${esc(r.kind ?? "")}" title="${esc(`${r.kind ?? "association"}: ${r.entity}.${r.foreignKey ?? ""}`)}">${esc(r.entity)}</span>`).join("");
  return `<p class="appmeta-note">What the application describes, each part a formal artifact valid against its runtime schema. ${rawLink("/meta")}</p>
    <table class="appstatus-table appmeta-table"><thead><tr><th>Part</th><th>What it holds</th><th>Runtime schema</th><th></th></tr></thead>
    <tbody>${(m.parts ?? []).map((p) => `<tr><td><b>${esc(p.part)}</b></td><td>${esc(p.about)}</td><td><code>${esc(p.schema)}</code> ${rawLink(p.schemaUrl, "schema")}</td><td>${rawLink(p.url)}${p.views?.catalog ? ` ${rawLink(p.views.catalog, "catalog")}` : ""}</td></tr>`).join("")}</tbody></table>
    <h4>The data model: ${entities.length} entities ${rawLink("/model")}</h4>
    <table class="appstatus-table appmeta-table"><thead><tr><th>Entity</th><th>Attributes</th><th>States</th><th>Operations</th><th>Records that belong to it, or refer to it</th></tr></thead>
    <tbody>${entities.map(([n, e]) => `<tr><td><b>${esc(n)}</b></td><td title="${esc(Object.keys(e.attributes ?? {}).join(", "))}">${Object.keys(e.attributes ?? {}).length}</td><td>${esc(states(e))}</td><td>${esc(Object.keys(e.operations ?? {}).join(", "))}</td><td>${rels(e)}</td></tr>`).join("")}</tbody></table>`;
}

// ---- Pages --------------------------------------------------------------------------------------------------------

function pages() {
  const p = cache.pages;
  if (!p) return `<p class="appstatus-muted">Building the pages…</p>`;
  if (p.error) return `<p class="appstatus-error">${esc(p.error)}</p>`;
  const ids = Object.keys(p.pages ?? {});
  if (!state.page || !p.pages[state.page]) state.page = ids[0];
  const page = p.pages[state.page];
  const picker = `<label class="appmeta-pick">Page <select data-meta-page>${ids.map((id) => `<option value="${esc(id)}" ${id === state.page ? "selected" : ""}>${esc(p.pages[id].title ?? id)} (${esc(id)})</option>`).join("")}</select></label>
    <span class="appstatus-muted">${page.pattern ? esc(page.pattern) : "page"}${page.saved ? ` · layout saved in pages/${esc(page.id ?? "")}.json` : ""} · for ${esc(page.roles?.length ? page.roles.join(", ") : "every role")}</span>
    <a class="appstatus-link" href="${esc(`${p.url}/?page=${encodeURIComponent(state.page)}`)}" target="_blank" rel="noreferrer">Open ↗</a>`;
  const tabs = `<div class="appmeta-tabs appmeta-subtabs">${PAGE_TABS.map(([t, l]) => `<button type="button" class="${state.pageTab === t ? "chosen" : ""}" data-meta-page-tab="${t}">${l}</button>`).join("")}</div>`;
  const body = { map: () => dataMap(page), panels: () => panelsOf(page), apis: () => pageApis(page), data: () => pageData(page) }[state.pageTab]();
  return `<div class="appmeta-pagebar">${picker}</div>${tabs}${body}`;
}

const listsOf = (page) => [...new Set([...Object.values(page.panels ?? {}).map((x) => x.from), ...Object.values(page.lookups ?? {}).map((l) => l.from)].filter(Boolean))];
const contextsIn = (v) => [...String(v ?? "").matchAll(/\{([\w-]+)(?:\.[\w-]+)?\}/g)].map((m) => m[1]);

/** The page as a graph: a panel chooses a context value; a panel reads where a field equals one; a filter narrows. */
function graphOf(page) {
  const nodes = [], edges = [];
  for (const [n, x] of Object.entries(page.panels ?? {})) nodes.push({ id: `p:${n}`, kind: "panel", name: n, panel: x });
  for (const [c, x] of Object.entries(page.context ?? {})) nodes.push({ id: `c:${c}`, kind: "context", name: c, context: x });
  const has = (id) => nodes.some((n) => n.id === id);
  for (const [n, x] of Object.entries(page.panels ?? {})) {
    if (x.chooses && has(`c:${x.chooses}`)) edges.push({ from: `p:${n}`, to: `c:${x.chooses}`, label: "chooses" });
    for (const [field, v] of Object.entries(x.where ?? {})) for (const c of contextsIn(v)) if (has(`c:${c}`)) edges.push({ from: `c:${c}`, to: `p:${n}`, label: `${field} = ${v}` });
    if (x.type === "Filter") for (const [m, y] of Object.entries(page.panels))
      if (m !== n && (x.applies ? x.applies.includes(m) : y.entity === x.entity && ["List", "Measures"].includes(y.type)))
        edges.push({ from: `p:${n}`, to: `p:${m}`, label: `filters: ${(x.filters ?? []).map((f) => f.name ?? f.field).join(", ")}` });
  }
  const layer = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  for (let i = 0; i < nodes.length; i++) for (const e of edges) if (layer[e.to] < layer[e.from] + 1 && layer[e.from] + 1 < nodes.length) layer[e.to] = layer[e.from] + 1;
  return { nodes, edges, layer };
}

const BOX = { panel: { w: 200, h: 58 }, context: { w: 170, h: 36 } }, COL = 260, GAP = 22, PAD = 12;

function dataMap(page) {
  const { nodes, edges, layer } = graphOf(page);
  const cols = {};
  for (const n of nodes) (cols[layer[n.id]] ??= []).push(n);
  const at = {};
  let height = 0;
  for (const [l, list] of Object.entries(cols)) {
    let y = PAD;
    for (const n of list) { const b = BOX[n.kind]; at[n.id] = { x: PAD + Number(l) * COL, y, ...b }; y += b.h + GAP; }
    height = Math.max(height, y);
  }
  const width = PAD * 2 + (Math.max(0, ...Object.keys(cols).map(Number)) + 1) * COL - (COL - BOX.panel.w);
  const edge = (e) => {
    const a = at[e.from], b = at[e.to];
    if (!a || !b) return "";
    const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, mx = (x1 + x2) / 2;
    return `<g class="appmeta-edge"><path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" marker-end="url(#appmeta-arrow)"/><text x="${mx}" y="${(y1 + y2) / 2 - 4}" text-anchor="middle">${esc(e.label)}</text></g>`;
  };
  const node = (n) => {
    const b = at[n.id];
    if (n.kind === "context") return `<g class="appmeta-node context" transform="translate(${b.x},${b.y})"><rect width="${b.w}" height="${b.h}" rx="${b.h / 2}"/>
      <text x="${b.w / 2}" y="15" text-anchor="middle">{${esc(n.name)}}</text><text x="${b.w / 2}" y="29" text-anchor="middle" class="small">${esc(n.context.entity)}.${esc(n.context.key ?? "id")}</text></g>`;
    const x = n.panel, count = x.type === "Filter" ? `${(x.filters ?? []).length} filters` : `${(x.select ?? []).length} fields`;
    return `<g class="appmeta-node panel" transform="translate(${b.x},${b.y})" data-meta-panel="${esc(n.name)}"><rect width="${b.w}" height="${b.h}" rx="5"/>
      <text x="10" y="18" class="title">${esc(String(x.title ?? n.name).slice(0, 26))}</text><text x="10" y="34" class="small">${esc(x.type)} · ${esc(x.entity ?? x.from)}</text>
      <text x="10" y="48" class="small">${esc(count)}${x.add ? " · add" : ""}${x.update ? " · edit" : ""}${x.remove ? " · remove" : ""}</text></g>`;
  };
  const lookups = Object.entries(page.lookups ?? {});
  return `<p class="appmeta-note">A list that <b>chooses</b> sets a value of the page's context, kept in its address; the panels that depend on it read the records where a field equals it; a <b>Filter</b> narrows the panels it applies to. Click a panel for its mapping.</p>
    <div class="appmeta-map"><svg width="${width}" height="${height}" role="img" aria-label="The page's panels and the context between them">
      <defs><marker id="appmeta-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>
      ${edges.map(edge).join("")}${nodes.map(node).join("")}</svg></div>
    ${lookups.length ? `<p class="appmeta-note"><b>Lookups</b> (read to name a reference): ${lookups.map(([, l]) => `<code class="appmeta-chip">${esc(l.from)}: ${esc(l.value)} → ${esc(l.label)}</code>`).join(" ")}</p>` : ""}`;
}

function panelsOf(page) {
  const names = Object.keys(page.panels ?? {});
  if (!state.panel || !page.panels[state.panel]) state.panel = names[0];
  const attrs = (entity) => cache.model?.body?.[entity]?.attributes ?? {};
  return `<div class="appmeta-pick-row">${names.map((n) => `<button type="button" class="${n === state.panel ? "chosen" : ""}" data-meta-panel="${esc(n)}">${esc(page.panels[n].title ?? n)}</button>`).join("")}</div>
    ${names.filter((n) => n === state.panel).map((n) => {
      const x = page.panels[n], a = attrs(x.entity);
      const facts = [["Type", esc(x.type)], ["Entity", esc(x.entity)], ["Reads (from)", x.from ? `<code>${esc(x.from)}</code>${x.each ? ` each <code>${esc(x.each)}</code>` : ""}` : ""],
        ["Where", x.where ? `<code>${esc(JSON.stringify(x.where))}</code>` : ""], ["Chooses", x.chooses ? `<code>{${esc(x.chooses)}}</code> (in the address: <code>?${esc(x.chooses)}=…</code>)` : ""],
        ["Search", esc((x.search ?? []).join(", "))], ["Narrows", x.type === "Filter" ? esc((x.applies ?? ["its entity's lists"]).join(", ")) : ""],
        ["Saves with", esc(["update", "add", "remove"].filter((k) => x[k]).map((k) => `${k}: ${x[k]}`).join(" · "))]].filter(([, v]) => v);
      const rows = x.type === "Filter"
        ? `<thead><tr><th>Filter</th><th>Field</th><th>Test</th><th>Type</th></tr></thead><tbody>${(x.filters ?? []).map((f) => `<tr><td><code>${esc(f.name ?? f.field)}</code></td><td>${esc(f.title ?? f.field)}</td><td>${esc(f.op ?? "equals")}</td><td>${esc(a[f.field]?.type ?? "")}${a[f.field]?.entity ? ` → ${esc(a[f.field].entity)}` : ""}</td></tr>`).join("")}</tbody>`
        : `<thead><tr><th>Field</th><th>Label</th><th>Property</th><th>Type</th><th>Edited</th><th>Bound</th></tr></thead><tbody>${(x.select ?? []).map((s) => `<tr><td><code>${esc(s.field)}</code></td><td>${esc(s.title ?? s.property)}</td><td>${esc(s.property)}</td><td>${esc(a[s.field]?.type ?? "")}${a[s.field]?.entity ? ` → ${esc(a[s.field].entity)}` : ""}</td><td>${s.edit ? "yes" : ""}</td><td>${Object.keys(x.where ?? {}).includes(s.field) ? "to the context" : ""}</td></tr>`).join("")}</tbody>`;
      return `<dl class="appmeta-facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl><table class="appstatus-table appmeta-table">${rows}</table>`;
    }).join("")}`;
}

function pageApis(page) {
  const model = cache.model?.body ?? {};
  const users = (list) => [...Object.entries(page.panels ?? {}).filter(([, x]) => x.from === list).map(([n]) => n), ...Object.entries(page.lookups ?? {}).filter(([, l]) => l.from === list).map(([n]) => `lookup ${n}`)];
  const offered = [...new Map(Object.entries(page.panels ?? {}).flatMap(([n, x]) => [...(x.operations ?? []), x.add, x.update, x.remove].filter(Boolean).map((id) => [id, n]))).entries()];
  // An operation's request, as the pages' source sends it (RuntimeSource.describe).
  const request = (id) => {
    const [entity, op] = String(id).split(".");
    if (/^read-one$/.test(op)) return ["GET", `/api/${entity}/{id}`];
    if (/^read-list$/.test(op)) return ["GET", `/api/${entity}`];
    const action = ACTION[op];
    if (action === "create") return ["POST", `/api/${entity}`];
    if (action === "update") return ["PATCH", `/api/${entity}/{id}`];
    if (action === "remove") return ["DELETE", `/api/${entity}/{id}`];
    return ["POST", `/api/${entity}/${op}`];
  };
  const rolesOf = (id) => {
    const [entity, op] = String(id).split(".");
    const name = op === "read-one" ? "get" : op === "read-list" ? "list" : op;
    const grants = model[entity]?.authorization;
    return grants ? Object.keys(grants[name] ?? {}) : ["*"];
  };
  return `<h4>Reads: the page data, read once when the page opens and again after a save</h4>
    <table class="appstatus-table appmeta-table"><thead><tr><th>Request</th><th>For</th></tr></thead>
    <tbody>${listsOf(page).map((l) => `<tr><td>${method("GET")} <code>/api/${esc(l)}</code></td><td>${esc(users(l).join(", "))}</td></tr>`).join("")}</tbody></table>
    <h4>Operations its panels offer</h4>
    <table class="appstatus-table appmeta-table"><thead><tr><th>Operation</th><th>Request</th><th>Panel</th><th>Who may run it</th></tr></thead>
    <tbody>${offered.map(([id, panel]) => { const [m, p] = request(id); return `<tr><td><code>${esc(id)}</code></td><td>${method(m)} <code>${esc(p)}</code></td><td>${esc(panel)}</td><td>${esc(who(rolesOf(id)))}</td></tr>`; }).join("")}</tbody></table>`;
}

function shapeOf(rows) {
  const shape = {};
  for (const r of rows) if (r && typeof r === "object") for (const [k, v] of Object.entries(r)) (shape[k] ??= new Set()).add(v === null || v === undefined ? "null" : Array.isArray(v) ? "array" : typeof v);
  return Object.entries(shape).map(([k, t]) => [k, [...t].join(" | ")]);
}

function pageData(page) {
  const lists = listsOf(page);
  if (!state.list || !lists.includes(state.list)) state.list = lists[0];
  const answer = cache.data[state.list];
  if (state.list && !answer) { const list = state.list; read(`/api/${encodeURIComponent(list)}?view`).then((a) => { cache.data[list] = a; render(); }); }
  const rows = Array.isArray(answer?.body) ? answer.body : [];
  return `<p class="appmeta-note">Each list the page reads, as the Workbench reads it (every record). What a person sees follows their roles.</p>
    <div class="appmeta-pick-row">${lists.map((l) => `<button type="button" class="${l === state.list ? "chosen" : ""}" data-meta-list="${esc(l)}">${esc(l)}${cache.data[l] && Array.isArray(cache.data[l].body) ? ` <span class="appstatus-muted">${cache.data[l].body.length}</span>` : ""}</button>`).join("")}</div>
    ${!answer ? `<p class="appstatus-muted">Reading ${esc(state.list)}…</p>` : answer.status !== 200 ? `<p class="appstatus-error">GET /api/${esc(state.list)}: ${esc(answer.status)} ${esc(answer.body?.message ?? "")}</p>` : `
      <table class="appstatus-table appmeta-table appmeta-shape"><thead><tr><th>Field</th><th>Type</th></tr></thead><tbody>${shapeOf(rows).map(([k, t]) => `<tr><td><code>${esc(k)}</code></td><td>${esc(t)}</td></tr>`).join("")}</tbody></table>
      <h4>Its ${rows.length} record${rows.length === 1 ? "" : "s"}</h4>
      ${answer.html ?? ""}`}`;
}

// ---- events -------------------------------------------------------------------------------------------------------

async function onClick(event) {
  const t = event.target instanceof Element ? event.target : null;
  if (!t?.closest("[data-app-meta]")) return;
  const by = (attr) => t.closest(`[${attr}]`)?.getAttribute(attr);
  if (t.closest("[data-meta-refresh]")) return load(true);
  const tab = by("data-meta-tab");
  if (tab) { state.tab = tab; state.raw = null; return load(); }
  const pageTab = by("data-meta-page-tab");
  if (pageTab) { state.pageTab = pageTab; return render(); }
  const panel = by("data-meta-panel");
  if (panel) { state.panel = panel; state.pageTab = "panels"; return render(); }
  const list = by("data-meta-list");
  if (list) { state.list = list; return render(); }
  if (t.closest("[data-meta-raw-close]")) { state.raw = null; return render(); }
  const raw = by("data-meta-raw");
  if (raw) {
    if (state.raw?.path === raw) { state.raw = null; return render(); }
    state.raw = { path: raw, text: "Reading…" }; render();
    const a = await read(`${raw}?view`).catch((e) => ({ text: e.message }));
    state.raw = { path: raw, html: a.html, text: a.text ?? (a.html ? "" : `${a.status}: nothing to show`) }; render();
  }
}

function onInput(event) {
  const t = event.target instanceof Element ? event.target : null;
  if (!t?.closest("[data-app-meta]")) return;
  if (t.matches("[data-meta-find]")) { state.find = t.value; render(); }
  else if (t.matches("[data-meta-page]") && event.type === "change") { state.page = t.value; state.panel = null; state.list = null; render(); }
}
