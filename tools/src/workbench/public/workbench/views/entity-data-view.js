// Entity instance-data CRUD (List, List+Details/Split, Grid, Profile, Show, Create/Edit) —
// extracted from app.js's entity-views block (ported from wp's entity-views.js + profile-view.js:
// Carbon markup swapped for plain HTML/CSS, shell.js's mountShell()/URLSearchParams-based
// routing swapped for direct fetch() + in-memory state). Feature set kept intact through this
// extraction too: List/Split/Grid/Profile view switching, child-relationship tabs, custom
// operations, page actions, and saved-page layout support all carry over unchanged in behavior.
// Reached via the [Live] header button on an entity document (see views/doc-viewer.js's openLiveView).
//
// Public surface is intentionally just loadEntityDataView() — every other function here
// (entityNavigate, entityBindRefLinks, the render* family, …) is internal, called only from
// within this module's own event handlers. app.js calls in via init(deps) once at startup,
// supplying the handful of app-shell callbacks this view needs to integrate with the rest of
// the page (hideAppHost, setAssistContext, setSystemTabRecord, the right-panel/breadcrumb
// helpers) — see init()'s own doc comment for the full contract.
import { getJson, putJson, postJson, currentUserRequestHeaders, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { setCurrentPath } from "../services/router.js";

const entityEsc = escapeHtml; // entity-views.js's own name for the escaper, kept locally so the
// ported body below reads the same as the source it was ported from.

let entityViewState = { shellPages: null, model: {}, architecture: {}, useCases: {} };
let entityGridEditingRow = null, entityGridColumnOrder = {}, entityGridColumnWidths = {};
let entitySearchTimer, entitySearchFocus = null;

// App-shell callbacks this view integrates with — bound once via init(), before
// loadEntityDataView() can be called. Kept as plain module-scope bindings (not passed down
// through every function call) since this whole module has exactly one caller (app.js) and one
// lifecycle (bind once at startup), same shape router.js's bindRouter() uses.
let hideAppHost = () => {};
let setAssistContext = () => {};
let setSystemTabRecord = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let applyNavSelection = () => {};
let renderBreadcrumb = () => {};

export function init(deps) {
  ({ hideAppHost, setAssistContext, setSystemTabRecord, clearTracePanel, loadFileDetails, applyNavSelection, renderBreadcrumb } = deps);
}

// ---- routing: in-memory state instead of entity-views.js's URLSearchParams, matching this
// file's own convention (loadTypesView, loadGraphView, ...) rather than a second URL scheme.
let _entityRoute = { entity: null, view: null, id: null, mode: null, q: "", pageId: null };
function entitySavedPage() {
  const pages = entityViewState.shellPages?.pages || [];
  return pages.find((p) => p.id === _entityRoute.pageId) || null;
}
function entityNavigate(params) {
  const page = entitySavedPage();
  const staysOnPage = page && (!params.entity || params.entity === page.entity) && (!params.view || params.view === page.view);
  _entityRoute = {
    entity: params.entity ?? _entityRoute.entity,
    view: params.view ?? (staysOnPage ? _entityRoute.view : null),
    id: "id" in params ? params.id : null,
    mode: params.mode ?? null,
    q: params.q ?? "",
    pageId: staysOnPage ? _entityRoute.pageId : (params.page ?? null),
  };
  renderEntityData();
}
function currentEntityName() { return _entityRoute.entity; }
function entityCurrentTitle(name) { return entitySavedPage()?.name || name; }

// ---- shared model helpers (ported verbatim from entity-views.js's logic) ----
function entityVisibleAttributes(e) {
  const arch = entityViewState.architecture;
  return Object.keys(e.attributes).filter((a) => !(arch?.constraints?.hideGeneratedKeys && e.attributes[a].generated) && !ENTITY_SYSTEM_PURPOSES.has(String(e.attributes[a].purpose || "").toLowerCase()));
}
const ENTITY_SYSTEM_PURPOSES = new Set(["key", "system", "audit"]);
function entityEditableAttributes(e) { return entityVisibleAttributes(e).filter((a) => !e.attributes[a].readOnly); }
function entityDisplayAttributes(e, panelId) {
  const page = entitySavedPage(), panel = page?.panels?.find((item) => item.id === panelId), fields = panel?.fields || page?.fields;
  return fields?.length ? fields.filter((a) => e.attributes[a]) : entityVisibleAttributes(e);
}
function entityPageOperationAllowed(entity, operation, panelId) {
  const page = entitySavedPage();
  if (!page?.operations) return true;
  return page.operations.some((item) => item.entity === entity && item.name === operation && (!panelId || !item.panels?.length || item.panels.includes(panelId)));
}
function entityPanelControlAllowed(panelId, control) {
  const panel = entitySavedPage()?.panels?.find((item) => item.id === panelId);
  return !panel?.controls || panel.controls.includes(control);
}
function entityPageActions(panelId) {
  const page = entitySavedPage();
  if (!page?.actions) return [];
  return Object.entries(page.actions).filter(([name, action]) => (!action.panel || action.panel === panelId) && entityPanelControlAllowed(panelId, "action:" + name));
}
function entityRelationshipPanels(entityName) {
  const page = entitySavedPage(), model = entityViewState.model;
  if (!page) return Object.entries(model[entityName].relationships || {}).map(([key, child]) => ({ id: "relation:" + key, relationship: key, label: child.label || key }));
  if (!page.panels?.length) return Object.entries(model[entityName].relationships || {}).map(([key, child]) => ({ id: "relation:" + key, kind: "related-list", entity: child.entity, relationship: key, label: child.label || key }));
  const regions = page.layout?.regions || [], order = new Map(regions.map((region) => [region.panel, region.order]));
  const tabPanels = new Set(regions.filter((region) => region.placement === "tabs").map((region) => region.panel));
  return page.panels.map((panel, index) => ({ ...panel, _pageOrder: index, relationship: panel.relationship || (panel.id?.startsWith("relation:") ? panel.id.slice("relation:".length) : undefined) }))
    .filter((panel) => (tabPanels.has(panel.id) || panel.kind === "related-list" || panel.id?.startsWith("relation:")) && panel.relationship)
    .sort((a, b) => (order.get(a.id) ?? a._pageOrder) - (order.get(b.id) ?? b._pageOrder));
}
function entitySplitPanelSizes() {
  const regions = entitySavedPage()?.layout?.regions || [], master = regions.find((region) => region.placement === "master"), detail = regions.find((region) => region.placement === "detail");
  return [Number(master?.size) || 50, Number(detail?.size) || 50];
}
function entityWireSplitResize(doc) {
  const page = entitySavedPage(), split = doc.querySelector(".split-view"), gutter = doc.querySelector(".split-gutter");
  if (!page || !split || !gutter) return;
  gutter.addEventListener("pointerdown", (event) => {
    event.preventDefault(); gutter.setPointerCapture(event.pointerId); gutter.classList.add("dragging");
    const move = (moveEvent) => { const box = split.getBoundingClientRect(), left = Math.max(20, Math.min(80, ((moveEvent.clientX - box.left) / box.width) * 100)); split.style.gridTemplateColumns = `minmax(0,${left}fr) 8px minmax(0,${100 - left}fr)`; gutter.dataset.left = String(left); };
    const up = async (upEvent) => {
      gutter.releasePointerCapture(upEvent.pointerId); gutter.classList.remove("dragging");
      gutter.removeEventListener("pointermove", move); gutter.removeEventListener("pointerup", up);
      const left = Number(gutter.dataset.left);
      if (!left) return;
      const layout = structuredClone(page.layout), master = layout.regions.find((region) => region.placement === "master"), detail = layout.regions.find((region) => region.placement === "detail");
      if (master) master.size = Math.round(left * 10) / 10;
      if (detail) detail.size = Math.round((100 - left) * 10) / 10;
      try {
        const saved = await putJson(`/pages/${encodeURIComponent(page.id)}`, { layout });
        const index = entityViewState.shellPages.pages.findIndex((item) => item.id === saved.id);
        if (index >= 0) entityViewState.shellPages.pages[index] = saved;
      } catch { /* best-effort — a failed resize-persist doesn't need to interrupt the view */ }
    };
    gutter.addEventListener("pointermove", move); gutter.addEventListener("pointerup", up);
  });
}
function entityDeclaredStates(states) {
  const values = states?.values;
  if (Array.isArray(values)) return Object.fromEntries(values.map((v) => [v, {}]));
  return values && typeof values === "object" ? values : {};
}
function entityStateLabel(states, name) { return entityDeclaredStates(states)[name]?.label || name; }
function entityConditionParts(condition, legacy = "equals") {
  if (condition === null || typeof condition !== "object") return legacy === "operator" ? { name: String(condition ?? "present"), value: "" } : { name: "equals", value: condition ?? "" };
  return { name: condition.condition || "equals", value: condition.value ?? "" };
}
function entityConditionHolds(record, field, condition) {
  const { name, value } = entityConditionParts(condition), actual = record?.[field], blank = actual == null || actual === "";
  if (name === "present") return !blank;
  if (name === "blank") return blank;
  if (name === "equals") return String(actual) === String(value);
  if (name === "notEquals") return String(actual) !== String(value);
  return true;
}
function entityBlockedReason(entity, record, spec) {
  const state = entity.stateAttribute ? record?.[entity.stateAttribute] : undefined;
  if (spec.action === "transition" && entity.stateAttribute) {
    const transition = entity.transitions?.[spec.transition];
    if (transition && !(transition.from || []).includes(state)) return `Not available while ${entityStateLabel(entity.states, state)}`;
  }
  for (const ruleName of spec.rules || []) {
    const rule = entity.rules?.[ruleName];
    if (!rule || (rule.kind ?? (rule.forbid ? "constraint" : "precondition")) !== "precondition" || !rule.when) continue;
    if (!Object.entries(rule.when).every(([field, condition]) => entityConditionHolds(record, field, condition))) return rule.message || rule.description || ruleName;
  }
  return "";
}
function entityLifecycleHtml(entity, record) {
  const declared = Object.entries(entityDeclaredStates(entity.states));
  if (!entity.stateAttribute || declared.length < 2) return "";
  const current = record?.[entity.stateAttribute];
  return `<div class="lifecycle">${declared.map(([state, spec]) => `<span class="entity-tag ${state === current ? "entity-tag-active" : ""}">${entityEsc(spec?.label || state)}${spec?.terminal ? " ●" : ""}</span>`).join(" ")}</div>`;
}
function entityDateFieldValue(type, value) {
  if (!value) return "";
  if (type === "date") return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMinutes = date.getTimezoneOffset();
  return new Date(date.getTime() - offsetMinutes * 60000).toISOString().slice(0, 16);
}
function entityDateFieldToStore(type, value) { if (!value) return ""; return type === "datetime" ? new Date(value).toISOString() : value; }
function entityDisplayValue(spec, value) {
  if (value == null || value === "") return "";
  if (spec.type === "date") { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value); if (!m) return entityEsc(value); return entityEsc(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString()); }
  if (spec.type === "datetime") { const d = new Date(value); if (Number.isNaN(d.getTime())) return entityEsc(value); return entityEsc(d.toLocaleString()); }
  return entityEsc(value);
}
function entityBusinessLabel(entityName, r) {
  const e = entityViewState.model[entityName], field = e.display || "name", spec = e.attributes[field], value = r?.[field];
  if (spec?.type === "reference" && value) return entityRefLabel(r, field);
  return value || r?.name || "";
}
// The server resolves every reference field's target label into record._labels[field] (see
// MemoryStore#resolveLabels), so this reads that instead of fetching the target record.
function entityRefLabel(r, field) {
  const v = r?.[field];
  if (!v) return "";
  return r._labels?.[field] ?? "Unknown";
}
function entityCellHtml(e, a, r) {
  const s = e.attributes[a], v = r[a];
  if (s.type === "reference" && v) return `<a href="#" class="entity-ref-link" data-entity="${entityEsc(s.entity)}" data-id="${entityEsc(v)}">${entityEsc(entityRefLabel(r, a))} →</a>`;
  return entityEsc(v);
}
function entityBindRefLinks(doc) {
  doc.querySelectorAll(".entity-ref-link, .entity-back-nav[data-entity]").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); entityNavigate({ entity: a.dataset.entity, id: a.dataset.id || null, mode: a.dataset.id ? "show" : null }); });
  });
}

async function entityApi(pathSuffix, options = {}) {
  if (options.body !== undefined) return options.method === "PATCH"
    ? (async () => { const res = await fetch(projectApiUrl(pathSuffix), { method: "PATCH", headers: { "content-type": "application/json", ...currentUserRequestHeaders() }, body: JSON.stringify(options.body) }); if (!res.ok) throw new Error(await res.text()); return res.status === 204 ? null : res.json(); })()
    : postJson(pathSuffix, options.body);
  if (options.method === "DELETE") { const res = await fetch(projectApiUrl(pathSuffix), { method: "DELETE", headers: currentUserRequestHeaders() }); if (!res.ok) throw new Error(await res.text()); return null; }
  return getJson(pathSuffix);
}

// notes.txt #10: List, Split (List + Details) removed — Grid and Profile cover the same ground
// with fewer, more distinct choices (List was a plainer Grid; Split was an unlabeled-tabs
// variant of Profile). Existing saved pages/links pointing at view=list or view=split still work
// (see renderEntityData's fallback below), they just no longer appear as picker choices.
function entityViewPickerHtml(active) {
  if (entitySavedPage()) return "";
  const views = [["grid", "Grid"], ["profile", "Profile"]];
  return `<div class="entity-view-picker">${views.map(([kind, label]) => `<button type="button" class="entity-view-picker-btn${kind === active ? " active" : ""}" data-view="${kind}">${entityEsc(label)}</button>`).join("")}</div>`;
}
function entityWireViewPicker(doc, name) {
  doc.querySelectorAll(".entity-view-picker-btn").forEach((btn) => btn.addEventListener("click", () => entityNavigate({ entity: name, view: btn.dataset.view })));
}
function entityWireSearch(doc, name, view) {
  const input = doc.getElementById ? null : doc.querySelector("#entityQ");
  if (!input) return;
  if (entitySearchFocus && entitySearchFocus.name === name && entitySearchFocus.view === view) {
    input.focus();
    input.setSelectionRange(entitySearchFocus.pos, entitySearchFocus.pos);
  }
  input.addEventListener("input", (event) => {
    clearTimeout(entitySearchTimer);
    const query = event.currentTarget.value;
    entitySearchFocus = { name, view, pos: event.currentTarget.selectionStart };
    entitySearchTimer = setTimeout(() => entityNavigate({ entity: name, ...(view ? { view } : {}), q: query || "" }), 250);
  });
}

export async function loadEntityDataView(name, opts = {}) {
  hideAppHost();
  try {
    const [model, architectureResp, useCases] = await Promise.all([
      getJson("/model"),
      getJson("/architecture"),
      getJson("/use-cases"),
    ]);
    let shellPages = null;
    try { shellPages = await getJson("/pages"); } catch { shellPages = { pages: [], defaultView: {} }; }
    entityViewState = { shellPages, model, architecture: architectureResp.architecture || {}, useCases };
  } catch (err) {
    document.getElementById("doc").innerHTML = `<p class="empty-state">Failed to load entity data: ${escapeHtml(String(err))}</p>`;
    return;
  }
  _entityRoute = { entity: name, view: opts.view || null, id: opts.id || null, mode: opts.mode || null, q: opts.q || "", pageId: opts.pageId || null };
  await renderEntityData();
}

async function renderEntityData() {
  const doc = document.getElementById("doc");
  const page = entitySavedPage();
  const name = currentEntityName() || page?.entity;
  if (!name || !entityViewState.model[name]) { doc.innerHTML = `<p class="empty-state">Unknown entity.</p>`; return; }
  const view = page?.layout?.displayStyle || page?.view || _entityRoute.view || entityViewState.shellPages?.defaultView?.[name] || "grid";
  const id = _entityRoute.id, mode = _entityRoute.mode;
  setCurrentPath(`entity-data:${name}`);
  document.getElementById("docTitle").textContent = entityCurrentTitle(name);
  renderBreadcrumb("");
  setAssistContext({ page: "Entity data", entity: name, view: mode || view, recordId: id || undefined });
  setSystemTabRecord(name, id);
  clearTracePanel();
  loadFileDetails("", { force: true });
  applyNavSelection();
  try {
    if (mode === "edit") await entityRenderEdit(doc, name, id);
    else if (mode === "show" && id) await entityRenderShow(doc, name, id);
    else if (view === "split") await entityRenderSplit(doc, name, _entityRoute.q || "", id);
    else if (view === "grid") await entityRenderGrid(doc, name, _entityRoute.q || "", id);
    else if (view === "profile") await entityRenderProfile(doc, name, _entityRoute.q || "", id);
    else await entityRenderList(doc, name, _entityRoute.q || "");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Error: ${escapeHtml(String(err))}</p>`;
  }
}

// ---- List ----
async function entityRenderList(doc, name, q) {
  let rows = await entityApi(`/data/${encodeURIComponent(name)}`);
  if (q) { const query = q.toLowerCase(); rows = rows.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(query))); }
  const e = entityViewState.model[name], attrs = entityDisplayAttributes(e, "list");
  const body = rows.map((r) => `<tr data-id="${entityEsc(r[e.key])}" class="clickable-row">${attrs.map((a) => `<td>${entityCellHtml(e, a, r)}</td>`).join("")}</tr>`);
  doc.innerHTML = `
    <div class="types-view">
      <div class="entity-view-head"><h1>${entityEsc(entityCurrentTitle(name))}</h1>${entityViewPickerHtml("list")}</div>
      <div class="roles-toolbar">
        ${entityPanelControlAllowed("list", "search") ? `<input type="search" class="roles-actor-name" style="max-width:260px" id="entityQ" aria-label="Search ${entityEsc(name)}" placeholder="Search ${entityEsc(name)}" value="${entityEsc(q)}">` : ""}
        ${entityPanelControlAllowed("list", "create") && entityPageOperationAllowed(name, "create", "list") ? `<button type="button" class="command-run-btn" id="entityCreateBtn">+ Create</button>` : ""}
      </div>
      <p class="muted">${rows.length} records</p>
      <table class="roles-table" style="max-width:none;width:100%"><thead><tr>${attrs.map((a) => `<th>${entityEsc(a)}</th>`).join("")}</tr></thead>
        <tbody>${body.join("") || `<tr><td colspan="${attrs.length}" class="muted">No records</td></tr>`}</tbody></table>
    </div>`;
  entityWireViewPicker(doc, name);
  doc.querySelector("#entityCreateBtn")?.addEventListener("click", () => entityNavigate({ entity: name, mode: "edit", id: null }));
  entityWireSearch(doc, name);
  doc.querySelectorAll("tr.clickable-row").forEach((row) => row.addEventListener("click", () => entityNavigate({ entity: name, id: row.dataset.id, mode: "show" })));
  entityBindRefLinks(doc);
}

// ---- List + Details (split) ----
async function entityRenderSplit(doc, name, q, selectedId) {
  let rows = await entityApi(`/data/${encodeURIComponent(name)}`);
  if (q) { const query = q.toLowerCase(); rows = rows.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(query))); }
  const e = entityViewState.model[name], attrs = entityDisplayAttributes(e, "list"), relationships = entityRelationshipPanels(name);
  const [masterSize, detailSize] = entitySplitPanelSizes(), resizable = Boolean(entitySavedPage());
  selectedId = selectedId && rows.some((r) => String(r[e.key]) === String(selectedId)) ? selectedId : rows[0]?.[e.key];
  const rowsHtml = rows.map((r) => `<tr data-id="${entityEsc(r[e.key])}" class="clickable-row ${String(r[e.key]) === String(selectedId) ? "selected" : ""}">${attrs.map((a) => `<td>${entityEsc(r[a])}</td>`).join("")}</tr>`).join("");
  doc.innerHTML = `
    <div class="types-view">
      <div class="entity-view-head"><h1>${entityEsc(entityCurrentTitle(name))}</h1>${entityViewPickerHtml("split")}</div>
      <div class="roles-toolbar">
        ${entityPanelControlAllowed("list", "search") ? `<input type="search" class="roles-actor-name" style="max-width:260px" id="entityQ" aria-label="Search ${entityEsc(name)}" placeholder="Search ${entityEsc(name)}" value="${entityEsc(q)}">` : ""}
        ${entityPanelControlAllowed("list", "create") && entityPageOperationAllowed(name, "create", "list") ? `<button type="button" class="command-run-btn" id="entityCreateBtn">+ Create</button>` : ""}
      </div>
      <div class="split-view" style="display:grid;grid-template-columns:${resizable ? `minmax(0,${masterSize}fr) 8px minmax(0,${detailSize}fr)` : "minmax(0,1fr) minmax(0,1fr)"};gap:12px">
        <div class="split-list"><p class="muted">${rows.length} records</p><table class="roles-table" style="max-width:none;width:100%"><thead><tr>${attrs.map((a) => `<th>${entityEsc(a)}</th>`).join("")}</tr></thead><tbody>${rowsHtml || `<tr><td colspan="${attrs.length}" class="muted">No records</td></tr>`}</tbody></table></div>
        ${resizable ? `<div class="split-gutter" role="separator" aria-label="Resize List and Detail panels" style="cursor:col-resize;background:var(--border)"></div>` : ""}
        <div class="split-detail" id="entitySplitDetail"><div id="entitySplitRecordContent">${selectedId ? "" : `<p class="muted">Select a record.</p>`}</div>${relationships.length ? `<div class="entity-tabs" role="tablist" aria-label="${entityEsc(entityCurrentTitle(name))} panels">${relationships.map((child) => `<button type="button" role="tab" class="entity-tab-btn" data-key="${entityEsc(child.relationship)}">${entityEsc(child.label)}</button>`).join("")}</div><div id="entitySplitChildContent" class="muted">${selectedId ? "Select a tab." : "Select a record."}</div>` : ""}</div>
      </div>
    </div>`;
  entityWireViewPicker(doc, name);
  entityWireSplitResize(doc);
  doc.querySelector("#entityCreateBtn")?.addEventListener("click", () => entityNavigate({ entity: name, mode: "edit", id: null }));
  entityWireSearch(doc, name, "split");
  doc.querySelectorAll("tr.clickable-row").forEach((row) => row.addEventListener("click", () => entityNavigate({ entity: name, view: "split", q, id: row.dataset.id })));
  if (selectedId) await entityRenderSplitDetail(doc, name, selectedId, q);
}
async function entityRenderSplitDetail(doc, name, id, q) {
  const panel = doc.querySelector("#entitySplitDetail"), recordPanel = doc.querySelector("#entitySplitRecordContent");
  if (!panel) return;
  const r = await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`), e = entityViewState.model[name], relationships = entityRelationshipPanels(name);
  const custom = Object.entries(e.operations || {}).filter(([operation, spec]) => (spec.action === "custom" || spec.action === "transition") && entityPanelControlAllowed("detail", "operation:" + operation) && entityPageOperationAllowed(name, operation, "detail"));
  const fields = entityDisplayAttributes(e, "detail").map((a) => {
    const s = e.attributes[a];
    const value = s.type === "reference" && r[a] ? `<a href="#" class="entity-ref-link" data-entity="${entityEsc(s.entity)}" data-id="${entityEsc(r[a])}">${entityEsc(entityRefLabel(r, a))} →</a>` : entityDisplayValue(s, r[a]);
    return `<div class="field"><strong>${entityEsc(a)}</strong><span>${value}</span></div>`;
  });
  recordPanel.innerHTML = `<div class="roles-toolbar"><h3>${entityEsc(entityBusinessLabel(name, r))}</h3>${entityPanelControlAllowed("detail", "update") && entityPageOperationAllowed(name, "update", "detail") ? `<button type="button" class="command-run-btn" id="entitySplitEditBtn">Edit</button>` : ""}${entityPanelControlAllowed("detail", "delete") && entityPageOperationAllowed(name, "delete", "detail") ? `<button type="button" class="command-run-btn" id="entitySplitDeleteBtn">Delete</button>` : ""}${custom.map(([operation, spec]) => `<button type="button" class="command-run-btn entity-op-btn" data-op="${entityEsc(operation)}">${entityEsc(spec.label || operation)}</button>`).join("")}</div>${fields.join("")}`;
  doc.querySelector("#entitySplitEditBtn")?.addEventListener("click", () => entityNavigate({ entity: name, id, mode: "edit" }));
  doc.querySelector("#entitySplitDeleteBtn")?.addEventListener("click", async () => {
    if (!confirm(`Delete this ${name}?`)) return;
    try { await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`, { method: "DELETE" }); entityNavigate({ entity: name, view: "split", q }); }
    catch (err) { alert(String(err)); }
  });
  recordPanel.querySelectorAll(".entity-op-btn").forEach((button) => button.addEventListener("click", () => entityOperate(name, id, button.dataset.op)));
  panel.querySelectorAll(".entity-tab-btn").forEach((btn) => btn.addEventListener("click", () => entityRenderChildTab(doc, name, id, btn.dataset.key, "split")));
  entityBindRefLinks(doc);
  if (relationships.length) await entityRenderChildTab(doc, name, id, relationships[0].relationship, "split");
}

// ---- Grid ----
function entityGridColumns(name, attrs) {
  const order = entityGridColumnOrder[name];
  if (!order) return attrs;
  const known = order.filter((a) => attrs.includes(a));
  const extra = attrs.filter((a) => !known.includes(a));
  return [...known, ...extra];
}
async function entityRenderGrid(doc, name, q, selectedId) {
  let rows = await entityApi(`/data/${encodeURIComponent(name)}`);
  if (q) { const query = q.toLowerCase(); rows = rows.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(query))); }
  const e = entityViewState.model[name], attrs = entityGridColumns(name, entityDisplayAttributes(e, "grid")), refs = {};
  for (const a of attrs) if (e.attributes[a].type === "reference") refs[a] = await entityApi(`/data/${encodeURIComponent(e.attributes[a].entity)}`);
  selectedId = selectedId && rows.some((r) => String(r[e.key]) === String(selectedId)) ? selectedId : undefined;
  const widths = entityGridColumnWidths[name] || {};
  const cols = `<colgroup>${attrs.map((a) => `<col${widths[a] ? ` style="width:${widths[a]}px"` : ""}>`).join("")}<col style="width:64px"></colgroup>`;
  const head = attrs.map((a, i) => `<th draggable="true" data-col="${entityEsc(a)}" data-col-index="${i}">${entityEsc(a)}${e.attributes[a].readOnly || a === e.key ? " 🔒" : ""}<span class="entity-grid-col-resize" data-resize-col="${entityEsc(a)}"></span></th>`).join("") + "<th></th>";
  const body = (await Promise.all(rows.map((r) => entityGridRowHtml(e, attrs, r, refs, String(r[e.key]) === String(selectedId), r[e.key] === entityGridEditingRow)))).join("");
  doc.innerHTML = `
    <div class="types-view">
      <div class="entity-view-head"><h1>${entityEsc(entityCurrentTitle(name))}</h1>${entityViewPickerHtml("grid")}</div>
      <div class="roles-toolbar">
        ${entityPanelControlAllowed("grid", "search") ? `<input type="search" class="roles-actor-name" style="max-width:260px" id="entityQ" aria-label="Search ${entityEsc(name)}" placeholder="Search ${entityEsc(name)}" value="${entityEsc(q)}">` : ""}
        ${entityPanelControlAllowed("grid", "create") && entityPageOperationAllowed(name, "create", "grid") ? `<button type="button" class="command-run-btn" id="entityCreateBtn">+ Create</button>` : ""}
      </div>
      <p class="muted">${rows.length} records — click a row to select it, double-click to edit, drag a header to reorder or its edge to resize</p>
      <table class="roles-table entity-grid-table" style="max-width:none;width:100%">${cols}<thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${attrs.length + 1}" class="muted">No records</td></tr>`}</tbody></table>
    </div>`;
  entityWireViewPicker(doc, name);
  doc.querySelector("#entityCreateBtn")?.addEventListener("click", () => entityNavigate({ entity: name, mode: "edit", id: null }));
  entityWireSearch(doc, name, "grid");
  entityWireGridRows(doc, name, e, attrs, refs, rows, q);
  entityWireGridColumns(doc, name, q, selectedId);
  doc.querySelectorAll(".entity-grid-delete-btn").forEach((btn) => btn.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    if (!confirm(`Delete this ${name}?`)) return;
    try { await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(btn.dataset.id)}`, { method: "DELETE" }); renderEntityData(); }
    catch (err) { alert(String(err)); }
  }));
}
async function entityGridRowHtml(e, attrs, r, refs, selected, editing) {
  const cells = editing
    ? await Promise.all(attrs.map((a) => entityGridCellInputHtml(e, a, r, refs[a])))
    : attrs.map((a) => `<td class="entity-grid-cell${e.attributes[a].readOnly || a === e.key ? " locked" : ""}">${entityCellHtml(e, a, r)}</td>`);
  const actionCell = editing
    ? `<td class="entity-grid-cell"><button type="button" class="command-run-btn entity-grid-save-btn" data-id="${entityEsc(r[e.key])}">Save</button><button type="button" class="command-run-btn entity-grid-cancel-btn">Cancel</button></td>`
    : `<td class="entity-grid-cell"><button type="button" class="roles-remove-btn entity-grid-delete-btn" data-id="${entityEsc(r[e.key])}" title="Delete">×</button></td>`;
  return `<tr data-row="${entityEsc(r[e.key])}" class="${selected ? "selected" : ""}${editing ? " editing" : ""}">${cells.join("")}${actionCell}</tr>`;
}
async function entityGridCellInputHtml(e, a, r, refRows) {
  const s = e.attributes[a], locked = s.readOnly || a === e.key;
  if (locked) return `<td class="entity-grid-cell locked">${entityCellHtml(e, a, r)}</td>`;
  if (s.type === "reference") {
    const options = (refRows || []).map((x) => `<option value="${entityEsc(x[entityViewState.model[s.entity].key])}" ${x[entityViewState.model[s.entity].key] === r[a] ? "selected" : ""}>${entityEsc(entityBusinessLabel(s.entity, x))}</option>`);
    return `<td class="entity-grid-cell" data-attr="${entityEsc(a)}"><select class="entity-grid-input notes-select" data-attr="${entityEsc(a)}"><option value="">—</option>${options.join("")}</select></td>`;
  }
  if (s.type === "enum") return `<td class="entity-grid-cell" data-attr="${entityEsc(a)}"><select class="entity-grid-input notes-select" data-attr="${entityEsc(a)}">${(s.values || []).map((v) => `<option ${v === r[a] ? "selected" : ""}>${entityEsc(v)}</option>`).join("")}</select></td>`;
  if (s.type === "boolean") return `<td class="entity-grid-cell" data-attr="${entityEsc(a)}"><input type="checkbox" class="entity-grid-input" data-attr="${entityEsc(a)}" ${r[a] ? "checked" : ""}></td>`;
  if (s.type === "date" || s.type === "datetime") return `<td class="entity-grid-cell" data-attr="${entityEsc(a)}"><input type="${s.type === "datetime" ? "datetime-local" : "date"}" class="entity-grid-input roles-actor-name" data-attr="${entityEsc(a)}" value="${entityDateFieldValue(s.type, r[a])}"></td>`;
  return `<td class="entity-grid-cell" data-attr="${entityEsc(a)}"><input type="text" class="entity-grid-input roles-actor-name" data-attr="${entityEsc(a)}" value="${entityEsc(r[a])}"></td>`;
}
function entityWireGridRows(doc, name, e, attrs, refs, rows, q) {
  doc.querySelectorAll(".entity-grid-table tbody tr[data-row]").forEach((row) => {
    const id = row.dataset.row;
    row.addEventListener("click", (ev) => {
      if (row.classList.contains("editing") || ev.target.closest(".entity-grid-delete-btn,.entity-grid-save-btn,.entity-grid-cancel-btn")) return;
      entityNavigate({ entity: name, view: "grid", q, id });
    });
    row.addEventListener("dblclick", (ev) => {
      if (row.classList.contains("editing") || ev.target.closest(".entity-grid-delete-btn")) return;
      entityGridEditingRow = id;
      renderEntityData();
    });
  });
  doc.querySelectorAll(".entity-grid-cancel-btn").forEach((btn) => btn.addEventListener("click", () => { entityGridEditingRow = null; renderEntityData(); }));
  doc.querySelectorAll(".entity-grid-save-btn").forEach((btn) => btn.addEventListener("click", async () => {
    const row = btn.closest("tr"), id = btn.dataset.id, data = {};
    row.querySelectorAll(".entity-grid-input").forEach((input) => {
      const a = input.dataset.attr, s = e.attributes[a];
      let value = s.type === "boolean" ? input.checked : input.value;
      if (s.type === "datetime" && value) value = entityDateFieldToStore("datetime", value);
      if (value === "" && s.type !== "boolean") value = null;
      data[a] = value;
    });
    try { await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`, { method: "PATCH", body: data }); entityGridEditingRow = null; renderEntityData(); }
    catch (err) { alert(String(err)); }
  }));
}
function entityWireGridColumns(doc, name, q, selectedId) {
  const table = doc.querySelector(".entity-grid-table");
  if (!table) return;
  let dragCol = null;
  table.querySelectorAll("th[data-col]").forEach((th) => {
    th.addEventListener("dragstart", (ev) => { dragCol = th.dataset.col; ev.dataTransfer.effectAllowed = "move"; });
    th.addEventListener("dragover", (ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; });
    th.addEventListener("drop", (ev) => {
      ev.preventDefault();
      const targetCol = th.dataset.col;
      if (!dragCol || dragCol === targetCol) return;
      const attrs = [...table.querySelectorAll("th[data-col]")].map((x) => x.dataset.col);
      const order = attrs.filter((a) => a !== dragCol);
      order.splice(order.indexOf(targetCol), 0, dragCol);
      entityGridColumnOrder[name] = order;
      entityNavigate({ entity: name, view: "grid", q, id: selectedId });
    });
  });
  table.querySelectorAll(".entity-grid-col-resize").forEach((handle) => {
    handle.addEventListener("pointerdown", (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const col = handle.dataset.resizeCol, th = handle.closest("th");
      const startX = ev.clientX, startWidth = th.getBoundingClientRect().width;
      const colIndex = [...table.querySelectorAll("th[data-col]")].indexOf(th);
      const colEl = table.querySelectorAll("colgroup col")[colIndex];
      function onMove(moveEv) { const next = Math.max(60, startWidth + (moveEv.clientX - startX)); if (colEl) colEl.style.width = next + "px"; }
      function onUp(upEv) { document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerup", onUp); const next = Math.max(60, startWidth + (upEv.clientX - startX)); entityGridColumnWidths[name] = { ...(entityGridColumnWidths[name] || {}), [col]: Math.round(next) }; }
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp, { once: true });
    });
  });
}

// ---- Show ----
function entityDetailHeaderHtml(name, id, r, e, { readOnly = false } = {}) {
  const custom = readOnly ? [] : Object.entries(e.operations || {}).filter(([operation, o]) => (o.action === "custom" || o.action === "transition") && entityPanelControlAllowed("detail", "operation:" + operation) && entityPageOperationAllowed(name, operation, "detail"));
  const semanticActions = readOnly ? [] : entityPageActions("detail");
  const fields = entityDisplayAttributes(e, "detail").map((a) => {
    const s = e.attributes[a];
    const value = s.type === "reference" && r[a] ? `<a href="#" class="entity-ref-link" data-entity="${entityEsc(s.entity)}" data-id="${entityEsc(r[a])}">${entityEsc(entityRefLabel(r, a))} →</a>` : entityDisplayValue(s, r[a]);
    return `<div class="field"><strong>${entityEsc(a)}</strong><span>${value}</span></div>`;
  });
  return `<p><a href="#" class="entity-back-nav" data-entity="${entityEsc(name)}">← ${entityEsc(name)}</a></p>
    <h1>${entityEsc(entityBusinessLabel(name, r))}</h1>
    <div class="roles-toolbar">
      ${entityPanelControlAllowed("detail", "update") && entityPageOperationAllowed(name, "update", "detail") ? `<button type="button" class="command-run-btn" id="entityShowEditBtn">Edit</button>` : ""}
      ${!readOnly && entityPanelControlAllowed("detail", "delete") && entityPageOperationAllowed(name, "delete", "detail") ? `<button type="button" class="command-run-btn" id="entityShowDeleteBtn">Delete</button>` : ""}
      ${custom.map(([n, o]) => { const blocked = entityBlockedReason(e, r, o); return blocked ? `<button type="button" class="command-run-btn" disabled title="${entityEsc(blocked)}">${entityEsc(o.label || n)}</button>` : `<button type="button" class="command-run-btn entity-op-btn" data-op="${entityEsc(n)}">${entityEsc(o.label || n)}</button>`; }).join("")}
      ${semanticActions.map(([n, a]) => `<button type="button" class="command-run-btn entity-page-action-btn" data-action="${entityEsc(n)}">${entityEsc(a.label || n)}</button>`).join("")}
    </div>
    ${entityLifecycleHtml(e, r)}
    ${fields.join("")}`;
}
function entityWireDetailHeader(doc, name, id) {
  doc.querySelector("#entityShowEditBtn")?.addEventListener("click", () => entityNavigate({ entity: name, id, mode: "edit" }));
  doc.querySelector("#entityShowDeleteBtn")?.addEventListener("click", async () => {
    if (!confirm(`Delete this ${name}?`)) return;
    try { await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`, { method: "DELETE" }); entityNavigate({ entity: name, id: null }); }
    catch (err) { alert(String(err)); }
  });
  doc.querySelectorAll(".entity-op-btn").forEach((btn) => btn.addEventListener("click", () => entityOperate(name, id, btn.dataset.op)));
  doc.querySelectorAll(".entity-page-action-btn").forEach((btn) => btn.addEventListener("click", () => entityRunPageAction(doc, btn.dataset.action, { entity: name, id })));
  entityBindRefLinks(doc);
}
// notes.txt #10: relationship panels used to be a shared tab strip (click a tab, one pane's
// content swaps) — converted to an accordion (each relationship is its own always-present
// <details>, loaded independently), matching Profile's entityProfileSectionHtml pattern below
// rather than introducing a third, different multi-panel convention.
async function entityRenderShow(doc, name, id) {
  const r = await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`), e = entityViewState.model[name];
  const relationships = entityRelationshipPanels(name);
  const sections = relationships.map((child) => entityProfileSectionHtml(child.label, `<div id="entityChildContent-${entityEsc(child.relationship)}" class="muted">Loading…</div>`)).join("");
  doc.innerHTML = `<div class="types-view">
    ${entityDetailHeaderHtml(name, id, r, e)}
    ${sections}
  </div>`;
  entityWireDetailHeader(doc, name, id);
  await Promise.all(relationships.map((child) => entityRenderChildTab(doc, name, id, child.relationship, "show", "entityChildContent-" + child.relationship)));
}
async function entityRunPageAction(doc, actionName, context = {}) {
  const action = entitySavedPage()?.actions?.[actionName];
  if (!action?.invoke) return alert("Page action is not configured.");
  const invocation = action.invoke;
  if (invocation.kind === "operation") {
    const entity = invocation.entity || context.entity;
    if (!entity || !entityViewState.model[entity]?.operations?.[invocation.operation]) return alert("Unknown operation for page action.");
    return entityOperate(entity, context.entity === entity ? context.id : undefined, invocation.operation);
  }
  if (invocation.kind !== "use-case") return alert("Unsupported page action invocation.");
  const uc = entityViewState.useCases[invocation.useCase];
  if (!uc) return alert("Unknown use case: " + invocation.useCase);
  const input = {};
  for (const [inputName, spec] of Object.entries(uc.inputs || {})) {
    if (spec.entity && context.id && spec.entity === context.entity) { input[inputName] = context.id; continue; }
    if (spec.entity) {
      const rows = await entityApi(`/data/${encodeURIComponent(spec.entity)}`), key = entityViewState.model[spec.entity]?.key;
      const answer = prompt((uc.title || uc.name) + " — " + inputName + "\n" + rows.map((row, index) => (index + 1) + ". " + entityBusinessLabel(spec.entity, row)).join("\n"));
      if (answer === null) return;
      const selected = rows[Number(answer) - 1];
      if (!selected) return alert("Select a valid number.");
      input[inputName] = selected[key];
      continue;
    }
    const answer = prompt((uc.title || uc.name) + " — " + inputName);
    if (answer === null) return;
    if (answer === "" && !spec.required) continue;
    input[inputName] = spec.type === "number" ? Number(answer) : answer;
  }
  try {
    const result = await entityApi(`/use-cases/${encodeURIComponent(invocation.useCase)}/run`, { method: "POST", body: input });
    if (context.entity && context.id) await entityRenderShow(doc, context.entity, context.id); else await renderEntityData();
    return result;
  } catch (err) { alert(String(err)); }
}

// ---- Profile: a record list alongside a detail pane (like Split), but every child
// relationship in the detail pane is its own expandable <details> section instead of a shared
// tab pane — all sections load and stay open at once.
function entityProfileSectionHtml(label, bodyHtml) {
  return `<details class="profile-section" open><summary>${entityEsc(label)}</summary><div>${bodyHtml}</div></details>`;
}
async function entityRenderProfile(doc, name, q, selectedId) {
  let rows = await entityApi(`/data/${encodeURIComponent(name)}`);
  if (q) { const query = q.toLowerCase(); rows = rows.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(query))); }
  const e = entityViewState.model[name], attrs = entityDisplayAttributes(e, "list");
  const [masterSize, detailSize] = entitySplitPanelSizes(), resizable = Boolean(entitySavedPage());
  selectedId = selectedId && rows.some((r) => String(r[e.key]) === String(selectedId)) ? selectedId : rows[0]?.[e.key];
  const rowsHtml = rows.map((r) => `<tr data-id="${entityEsc(r[e.key])}" class="clickable-row ${String(r[e.key]) === String(selectedId) ? "selected" : ""}">${attrs.map((a) => `<td>${entityEsc(r[a])}</td>`).join("")}</tr>`).join("");
  doc.innerHTML = `
    <div class="types-view">
      <div class="entity-view-head"><h1>${entityEsc(entityCurrentTitle(name))}</h1>${entityViewPickerHtml("profile")}</div>
      <div class="roles-toolbar">
        ${entityPanelControlAllowed("list", "search") ? `<input type="search" class="roles-actor-name" style="max-width:260px" id="entityQ" aria-label="Search ${entityEsc(name)}" placeholder="Search ${entityEsc(name)}" value="${entityEsc(q)}">` : ""}
        ${entityPanelControlAllowed("list", "create") && entityPageOperationAllowed(name, "create", "list") ? `<button type="button" class="command-run-btn" id="entityCreateBtn">+ Create</button>` : ""}
      </div>
      <div class="split-view" style="display:grid;grid-template-columns:${resizable ? `minmax(0,${masterSize}fr) 8px minmax(0,${detailSize}fr)` : "minmax(0,1fr) minmax(0,1fr)"};gap:12px">
        <div class="split-list"><p class="muted">${rows.length} records</p><table class="roles-table" style="max-width:none;width:100%"><thead><tr>${attrs.map((a) => `<th>${entityEsc(a)}</th>`).join("")}</tr></thead><tbody>${rowsHtml || `<tr><td colspan="${attrs.length}" class="muted">No records</td></tr>`}</tbody></table></div>
        ${resizable ? `<div class="split-gutter" role="separator" aria-label="Resize List and Detail panels" style="cursor:col-resize;background:var(--border)"></div>` : ""}
        <div class="split-detail profile-view" id="entityProfileDetail">${selectedId ? "" : `<p class="muted">Select a record.</p>`}</div>
      </div>
    </div>`;
  entityWireViewPicker(doc, name);
  entityWireSplitResize(doc);
  doc.querySelector("#entityCreateBtn")?.addEventListener("click", () => entityNavigate({ entity: name, mode: "edit", id: null }));
  entityWireSearch(doc, name, "profile");
  doc.querySelectorAll("tr.clickable-row").forEach((row) => row.addEventListener("click", () => entityNavigate({ entity: name, view: "profile", q, id: row.dataset.id })));
  if (selectedId) await entityRenderProfileDetail(doc, name, selectedId);
}
async function entityRenderProfileDetail(doc, name, id) {
  const panel = doc.querySelector("#entityProfileDetail");
  if (!panel) return;
  const r = await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`), e = entityViewState.model[name], relationships = entityRelationshipPanels(name);
  const sections = relationships.map((child) => entityProfileSectionHtml(child.label, `<div id="entityChildContent-${entityEsc(child.relationship)}" class="muted">Loading…</div>`)).join("");
  panel.innerHTML = entityDetailHeaderHtml(name, id, r, e, { readOnly: true }) + sections;
  entityWireDetailHeader(doc, name, id);
  await Promise.all(relationships.map((child) => entityRenderChildTab(doc, name, id, child.relationship, "profile", "entityChildContent-" + child.relationship)));
}
async function entityOperate(name, id, opName) {
  const op = entityViewState.model[name].operations[opName], data = {};
  for (const [p, s] of Object.entries(op.parameters || {})) {
    if (s.type === "reference") {
      const rows = await entityApi(`/data/${encodeURIComponent(s.entity)}`), key = entityViewState.model[s.entity].key;
      const labels = rows.map((x) => entityBusinessLabel(s.entity, x));
      const answer = prompt((op.label || opName) + " — " + p + "\n" + labels.map((value, index) => (index + 1) + ". " + value).join("\n"));
      if (answer === null) return;
      const selected = rows[Number(answer) - 1];
      if (!selected) { alert("Select a valid number."); return; }
      data[p] = selected[key];
    } else {
      const answer = prompt((op.label || opName) + " — " + p);
      if (answer === null) return;
      data[p] = answer;
    }
  }
  try { await entityApi(`/api/${encodeURIComponent(name)}/${encodeURIComponent(opName)}`, { method: "POST", body: { id, data } }); entityNavigate({ entity: name, id, mode: "show" }); }
  catch (err) { alert(String(err)); }
}

// ---- Child tabs (relationship records under a parent record) ----
async function entityRenderChildTab(doc, parent, id, key, context = "show", contentId) {
  contentId ||= context === "split" ? "entitySplitChildContent" : "entityChildContent";
  const container = context === "split" ? doc.querySelector("#entitySplitDetail") : doc;
  container?.querySelectorAll(".entity-tab-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.key === key));
  const p = entityViewState.model[parent], child = p.relationships[key], ce = entityViewState.model[child.entity];
  const rows = await entityApi(`/data/${encodeURIComponent(child.entity)}?${encodeURIComponent(child.foreignKey)}=${encodeURIComponent(id)}`);
  const attrs = entityDisplayAttributes(ce, "relation:" + key).filter((a) => a !== child.foreignKey);
  let body = "";
  for (const r of rows) {
    let cells = "";
    for (const a of attrs) { const s = ce.attributes[a]; const v = r[a]; let html; if (s.type === "reference") html = entityEsc(entityRefLabel(r, a)); else if (s.type === "date" || s.type === "datetime") html = entityDisplayValue(s, v); else html = entityEsc(v); cells += `<td>${html}</td>`; }
    body += `<tr>${cells}<td>${entityPanelControlAllowed("relation:" + key, "update") && entityPageOperationAllowed(child.entity, "update", "relation:" + key) ? `<button type="button" class="command-run-btn entity-child-edit-btn" data-id="${entityEsc(r[ce.key])}">Edit</button>` : ""}${entityPanelControlAllowed("relation:" + key, "delete") && entityPageOperationAllowed(child.entity, "delete", "relation:" + key) ? `<button type="button" class="roles-remove-btn entity-child-remove-btn" data-id="${entityEsc(r[ce.key])}" title="Remove">×</button>` : ""}</td></tr>`;
  }
  const contentEl = doc.querySelector(`#${contentId}`);
  // If the user navigated away while the /data fetch above was in flight, the tab pane this
  // call was rendering into no longer exists — bail out rather than crash on a null element.
  if (!contentEl) return;
  const semanticActions = entityPageActions("relation:" + key);
  contentEl.innerHTML = `<div class="roles-toolbar"><strong>${entityEsc(child.label || key)}</strong><span class="muted">${rows.length} records</span>${entityPanelControlAllowed("relation:" + key, "create") && entityPageOperationAllowed(child.entity, "create", "relation:" + key) ? `<button type="button" class="command-run-btn entity-child-add-btn">+ Add</button>` : ""}${semanticActions.map(([actionName, action]) => `<button type="button" class="command-run-btn entity-child-page-action-btn" data-action="${entityEsc(actionName)}">${entityEsc(action.label || actionName)}</button>`).join("")}</div>
    <table class="roles-table" style="max-width:none;width:100%"><tr>${attrs.map((a) => `<th>${entityEsc(a)}</th>`).join("")}<th>Actions</th></tr>${body}</table>`;
  contentEl.querySelector(".entity-child-add-btn")?.addEventListener("click", () => entityRenderChildForm(doc, parent, id, key, undefined, context, contentId));
  contentEl.querySelectorAll(".entity-child-page-action-btn").forEach((btn) => btn.addEventListener("click", () => entityRunPageAction(doc, btn.dataset.action, { entity: parent, id })));
  contentEl.querySelectorAll(".entity-child-edit-btn").forEach((btn) => btn.addEventListener("click", async () => { const record = rows.find((r) => String(r[ce.key]) === btn.dataset.id); entityRenderChildForm(doc, parent, id, key, record, context, contentId); }));
  contentEl.querySelectorAll(".entity-child-remove-btn").forEach((btn) => btn.addEventListener("click", async () => {
    if (!confirm("Remove this related record?")) return;
    await entityApi(`/data/${encodeURIComponent(child.entity)}/${encodeURIComponent(btn.dataset.id)}`, { method: "DELETE" });
    if (context === "split") await entityRenderSplitDetail(doc, parent, id);
    else if (context === "profile") await entityRenderChildTab(doc, parent, id, key, context, contentId);
    else await entityRenderShow(doc, parent, id);
  }));
}
async function entityRenderChildForm(doc, parent, parentId, key, record, context, contentId) {
  const child = entityViewState.model[parent].relationships[key], name = child.entity, e = entityViewState.model[name], refs = {};
  for (const [a, s] of Object.entries(e.attributes)) if (s.type === "reference" && a !== child.foreignKey) refs[a] = await entityApi(`/data/${encodeURIComponent(s.entity)}`);
  const attrs = entityEditableAttributes(e).filter((a) => a !== child.foreignKey);
  const fields = await Promise.all(attrs.map((a) => entityFieldHtml(e, a, record || {}, refs)));
  contentId ||= context === "split" ? "entitySplitChildContent" : "entityChildContent";
  const contentEl = doc.querySelector(`#${contentId}`);
  if (!contentEl) return; // navigated away while the reference-option/field lookups above were in flight
  contentEl.innerHTML = `<p><a href="#" class="entity-child-form-cancel">← Cancel</a></p><h2>${record ? "Edit" : "Add"} ${entityEsc(name)}</h2><form id="entityChildForm" class="notes-card">${fields.join("")}<button type="submit" class="command-run-btn">Save</button></form>`;
  contentEl.querySelector(".entity-child-form-cancel").addEventListener("click", (e2) => { e2.preventDefault(); entityRenderChildTab(doc, parent, parentId, key, context, contentId); });
  contentEl.querySelector("#entityChildForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    Object.keys(data).forEach((k) => { if (data[k] === "") delete data[k]; else if (e.attributes[k]?.type === "datetime") data[k] = entityDateFieldToStore("datetime", data[k]); });
    try {
      if (record) await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(record[e.key])}`, { method: "PATCH", body: data });
      else { data[child.foreignKey] = parentId; await entityApi(`/data/${encodeURIComponent(name)}`, { method: "POST", body: data }); }
      await entityRenderChildTab(doc, parent, parentId, key, context, contentId);
    } catch (err) { alert(String(err)); }
  });
}

// ---- Create / Edit form ----
async function entityFieldHtml(e, a, r, refs) {
  const s = e.attributes[a];
  if (s.type === "reference") {
    const options = (refs[a] || []).map((x) => `<option value="${entityEsc(x[entityViewState.model[s.entity].key])}" ${x[entityViewState.model[s.entity].key] === r[a] ? "selected" : ""}>${entityEsc(entityBusinessLabel(s.entity, x))}</option>`);
    return `<label class="notes-field-label">${entityEsc(a)}${s.required ? " *" : ""}<select name="${entityEsc(a)}" class="notes-select"><option value="">—</option>${options.join("")}</select></label>`;
  }
  if (s.type === "enum") return `<label class="notes-field-label">${entityEsc(a)}${s.required ? " *" : ""}<select name="${entityEsc(a)}" class="notes-select">${(s.values || []).map((v) => `<option ${v === r[a] ? "selected" : ""}>${entityEsc(v)}</option>`).join("")}</select></label>`;
  if (s.type === "date" || s.type === "datetime") return `<label class="notes-field-label">${entityEsc(a)}${s.required ? " *" : ""}<input type="${s.type === "datetime" ? "datetime-local" : "date"}" name="${entityEsc(a)}" class="roles-actor-name" value="${entityDateFieldValue(s.type, r[a])}" ${s.required ? "required" : ""}></label>`;
  if (s.type === "boolean") return `<label class="notes-field-label"><input type="checkbox" name="${entityEsc(a)}" ${r[a] ? "checked" : ""}> ${entityEsc(a)}</label>`;
  return `<label class="notes-field-label">${entityEsc(a)}${s.required ? " *" : ""}<input name="${entityEsc(a)}" class="roles-actor-name" value="${entityEsc(r[a])}" ${s.required ? "required" : ""}></label>`;
}
async function entityRenderEdit(doc, name, id) {
  const e = entityViewState.model[name], r = id ? await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`) : {}, refs = {};
  for (const [a, s] of Object.entries(e.attributes)) if (s.type === "reference") refs[a] = await entityApi(`/data/${encodeURIComponent(s.entity)}`);
  const fields = await Promise.all(entityEditableAttributes(e).map((a) => entityFieldHtml(e, a, r, refs)));
  doc.innerHTML = `<div class="types-view"><p><a href="#" class="entity-edit-cancel">← Cancel</a></p><h1>${id ? "Edit" : "Create"} ${entityEsc(name)}</h1><form id="entityForm" class="notes-card">${fields.join("")}<button type="submit" class="command-run-btn">Save</button></form></div>`;
  doc.querySelector(".entity-edit-cancel").addEventListener("click", (e2) => { e2.preventDefault(); entityNavigate(id ? { entity: name, id, mode: "show" } : { entity: name, id: null }); });
  doc.querySelector("#entityForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    Object.keys(data).forEach((k) => { if (data[k] === "") delete data[k]; else if (e.attributes[k]?.type === "datetime") data[k] = entityDateFieldToStore("datetime", data[k]); });
    try {
      const saved = id ? await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`, { method: "PATCH", body: data }) : await entityApi(`/data/${encodeURIComponent(name)}`, { method: "POST", body: data });
      entityNavigate({ entity: name, id: saved[e.key], mode: "show" });
    } catch (err) { alert(String(err)); }
  });
}
