// Entity instance data: Profile (the default), Grid, Show, and Create/Edit, with related records,
// operations, page actions, and saved-page layouts. Read-only until the user turns editing on.
// Hosted by the Entity Data window (entity-data.html / entity-data-app.js), opened by [Live ↗] on
// an entity document; the Workbench itself no longer shows entity data in place.
//
// Public surface: init(deps) binds the host's optional hooks (onRoute, setSystemTabRecord, …;
// any left out is a no-op), loadEntityDataView() opens an entity, navigateEntity() moves within
// it. Everything else here is internal, called from this module's own event handlers.
import { getJson, putJson, postJson, currentUserRequestHeaders, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { setCurrentPath } from "../services/router.js";

const entityEsc = escapeHtml;

let entityViewState = { shellPages: null, model: {}, architecture: {}, useCases: {} };
let entityGridEditingRow = null, entityGridColumnOrder = {}, entityGridColumnWidths = {};
let entitySearchTimer, entitySearchFocus = null;
// Read-only until the user turns editing on (the ✏️ toggle in the view's head); remembered across
// pages. Every editing control carries .entity-edit-control and is hidden by CSS while it is off.
const ENTITY_EDITING_KEY = "mde-workbench:entity-editing";
let entityEditing = (() => { try { return localStorage.getItem(ENTITY_EDITING_KEY) === "1"; } catch { return false; } })();
function entityRootClass(alwaysEditing = false) { return `types-view entity-data-view${entityEditing || alwaysEditing ? " editing" : ""}`; }
function entityEditToggleHtml() {
  return `<button type="button" class="entity-edit-toggle${entityEditing ? " active" : ""}" aria-pressed="${entityEditing}" title="${entityEditing ? "Done editing" : "Edit: show create, edit, delete, and operations"}">${entityEditing ? "✓ Done" : "✏️ Edit"}</button>`;
}
function entityWireEditToggle(doc) {
  doc.querySelectorAll(".entity-edit-toggle").forEach((btn) => btn.addEventListener("click", () => {
    entityEditing = !entityEditing;
    try { localStorage.setItem(ENTITY_EDITING_KEY, entityEditing ? "1" : "0"); } catch { /* ignore */ }
    if (!entityEditing) entityGridEditingRow = null;
    renderEntityData();
  }));
}
// An attribute's display name: "customerId" (a reference) -> "Customer", "isPrimary" -> "Is primary".
function entityAttrLabel(e, a) {
  const spec = e?.attributes?.[a];
  const base = spec?.type === "reference" ? a.replace(/(_id|Id)$/, "") || a : a;
  const words = base.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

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
// Told the route (entity, view, record) on every render: the standalone Entity Data window
// (entity-data.html) keeps its URL and its entity list in step with it.
let onRoute = () => {};

// Any hook left out keeps its no-op, so a host other than the Workbench (entity-data.html)
// passes only what it uses.
export function init(deps = {}) {
  const noop = () => {};
  ({ hideAppHost = noop, setAssistContext = noop, setSystemTabRecord = noop, clearTracePanel = noop, loadFileDetails = noop, applyNavSelection = noop, renderBreadcrumb = noop, onRoute = noop } = deps);
}

// Moves to another entity, view, or record (the standalone window's entity list uses it).
export function navigateEntity(params) { entityNavigate(params); }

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
  // A generated key is the system's, not the user's: never shown (a natural key, typed in, is).
  return Object.keys(e.attributes).filter((a) => !(e.attributes[a].generated || (a === e.key && arch?.constraints?.hideGeneratedKeys)) && !ENTITY_SYSTEM_PURPOSES.has(String(e.attributes[a].purpose || "").toLowerCase()));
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
  const e = entityViewState.model[entityName], fields = [].concat(e.display || "name");
  if (fields.length > 1) return fields.map((f) => r?.[f]).filter(Boolean).join(" ");
  const field = fields[0], spec = e.attributes[field], value = r?.[field];
  if (spec?.type === "reference" && value) return entityRefLabel(r, field);
  if (value || r?.name) return value || r.name;
  // No naming attribute: the record's first two plain values, as the runtime labels it.
  return Object.entries(e.attributes || {})
    .filter(([n, spec]) => !spec.generated && n !== e.key && ["string", "enum", "date", "datetime", "number"].includes(spec.type) && r?.[n] != null && r[n] !== "")
    .slice(0, 2).map(([n]) => String(r[n])).join(" · ");
}
// The server resolves every reference field's target label into record._labels[field] (see
// the runtime engine's labels()), so this reads that instead of fetching the target record.
function entityRefLabel(r, field) {
  const v = r?.[field];
  if (!v) return "";
  return r._labels?.[field] || "Unknown";
}
function entityCellHtml(e, a, r) {
  const s = e.attributes[a], v = r[a];
  if (s.type === "reference" && v) return `<a href="#" class="entity-ref-link" data-entity="${entityEsc(s.entity)}" data-id="${entityEsc(v)}">${entityEsc(entityRefLabel(r, a))} →</a>`;
  return entityEsc(v);
}
function entityBindRefLinks(doc) {
  // Every view's links are bound here once (renderEntityData binds after each render): an unbound
  // href="#" would make the browser navigate, and the Workbench treat that as going Home.
  doc.querySelectorAll(".entity-ref-link, .entity-back-nav[data-entity]").forEach((a) => {
    if (a.dataset.bound) return;
    a.dataset.bound = "1";
    // stopPropagation: a link inside a clickable row opens the linked record, not the row's.
    a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); entityNavigate({ entity: a.dataset.entity, id: a.dataset.id || null, mode: a.dataset.id ? "show" : null }); });
  });
}

async function entityApi(pathSuffix, options = {}) {
  if (options.body !== undefined) return options.method === "PATCH"
    ? (async () => { const res = await fetch(projectApiUrl(pathSuffix), { method: "PATCH", headers: { "content-type": "application/json", ...currentUserRequestHeaders() }, body: JSON.stringify(options.body) }); if (!res.ok) throw new Error(await res.text()); return res.status === 204 ? null : res.json(); })()
    : postJson(pathSuffix, options.body);
  if (options.method === "DELETE") { const res = await fetch(projectApiUrl(pathSuffix), { method: "DELETE", headers: currentUserRequestHeaders() }); if (!res.ok) throw new Error(await res.text()); return null; }
  return getJson(pathSuffix);
}

// The heading names the entity (or the saved page). Moving to another entity is the Entity Data
// window's entity list, not a picker here.
function entityTitleHtml(name) {
  const description = entityViewState.model[name]?.description;
  return `<div class="entity-title"><h1>${entityEsc(entityCurrentTitle(name))}</h1>${description ? `<p class="entity-description">${entityEsc(description)}</p>` : ""}</div>`;
}
function entityViewPickerHtml(active) {
  if (entitySavedPage()) return "";
  const views = [["grid", "Grid"], ["profile", "Profile"]];
  return `<div class="entity-view-picker">${views.map(([kind, label]) => `<button type="button" class="entity-view-picker-btn${kind === active ? " active" : ""}" data-view="${kind}">${entityEsc(label)}</button>`).join("")}</div>`;
}
function entityWireViewPicker(doc, name) {
  entityWireEditToggle(doc);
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
  // An older saved page, default, or link may still name a removed view: a List shows as a Grid,
  // a Split as a Profile.
  const named = page?.layout?.displayStyle || page?.view || _entityRoute.view || entityViewState.shellPages?.defaultView?.[name] || "profile";
  const view = named === "list" || named === "grid" ? "grid" : "profile";
  const id = _entityRoute.id, mode = _entityRoute.mode;
  setCurrentPath(`entity-data:${name}`);
  const title = document.getElementById("docTitle");
  if (title) title.textContent = entityCurrentTitle(name);
  onRoute({ entity: name, view, id: id || null, mode: mode || null, q: _entityRoute.q || "" });
  renderBreadcrumb("");
  setAssistContext({ page: "Entity data", entity: name, view: mode || view, recordId: id || undefined });
  setSystemTabRecord(name, id);
  clearTracePanel();
  loadFileDetails("", { force: true });
  applyNavSelection();
  try {
    if (mode === "edit") await entityRenderEdit(doc, name, id);
    else if (mode === "show" && id) await entityRenderShow(doc, name, id);
    else if (view === "grid") await entityRenderGrid(doc, name, _entityRoute.q || "", id);
    else await entityRenderProfile(doc, name, _entityRoute.q || "", id);
    entityBindRefLinks(doc);
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Error: ${escapeHtml(String(err))}</p>`;
  }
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
  const head = attrs.map((a, i) => `<th draggable="true" data-col="${entityEsc(a)}" data-col-index="${i}">${entityEsc(entityAttrLabel(e, a))}${e.attributes[a].readOnly || a === e.key ? " 🔒" : ""}<span class="entity-grid-col-resize" data-resize-col="${entityEsc(a)}"></span></th>`).join("") + `<th class="entity-edit-control"></th>`;
  const body = (await Promise.all(rows.map((r) => entityGridRowHtml(e, attrs, r, refs, String(r[e.key]) === String(selectedId), r[e.key] === entityGridEditingRow)))).join("");
  doc.innerHTML = `
    <div class="${entityRootClass()}">
      <div class="entity-view-head">${entityTitleHtml(name)}<div class="entity-view-head-tools">${entityEditToggleHtml()}${entityViewPickerHtml("grid")}</div></div>
      <div class="roles-toolbar">
        ${entityPanelControlAllowed("grid", "search") ? `<input type="search" class="roles-actor-name" style="max-width:260px" id="entityQ" aria-label="Search ${entityEsc(name)}" placeholder="Search ${entityEsc(name)}" value="${entityEsc(q)}">` : ""}
        ${entityPanelControlAllowed("grid", "create") && entityPageOperationAllowed(name, "create", "grid") ? `<button type="button" class="command-run-btn entity-edit-control entity-icon-btn" id="entityCreateBtn" title="Create ${entityEsc(name)}" aria-label="Create ${entityEsc(name)}">＋</button>` : ""}
      </div>
      <p class="muted">${rows.length} records — click a row to select it${entityEditing ? ", double-click to edit" : ""}, drag a header to reorder or its edge to resize</p>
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
    ? `<td class="entity-grid-cell"><button type="button" class="command-run-btn entity-edit-control entity-grid-save-btn" data-id="${entityEsc(r[e.key])}">Save</button><button type="button" class="command-run-btn entity-edit-control entity-grid-cancel-btn">Cancel</button></td>`
    : `<td class="entity-grid-cell entity-edit-control"><button type="button" class="roles-remove-btn entity-edit-control entity-grid-delete-btn" data-id="${entityEsc(r[e.key])}" title="Delete">×</button></td>`;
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
      if (!entityEditing || row.classList.contains("editing") || ev.target.closest(".entity-grid-delete-btn")) return;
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
function entityDetailHeaderHtml(name, id, r, e, { readOnly = false, back = true } = {}) {
  const custom = readOnly ? [] : Object.entries(e.operations || {}).filter(([operation, o]) => (o.action === "custom" || o.action === "transition") && entityPanelControlAllowed("detail", "operation:" + operation) && entityPageOperationAllowed(name, operation, "detail"));
  const semanticActions = readOnly ? [] : entityPageActions("detail");
  const fields = entityDisplayAttributes(e, "detail").map((a) => {
    const s = e.attributes[a];
    const value = s.type === "reference" && r[a] ? `<a href="#" class="entity-ref-link" data-entity="${entityEsc(s.entity)}" data-id="${entityEsc(r[a])}">${entityEsc(entityRefLabel(r, a))} →</a>` : entityDisplayValue(s, r[a]);
    return `<div class="field"><strong>${entityEsc(entityAttrLabel(e, a))}</strong><span>${value}</span></div>`;
  });
  return `${back ? `<p class="entity-back-row"><a href="#" class="entity-back-nav" data-entity="${entityEsc(name)}">← ${entityEsc(name)}</a>${entityEditToggleHtml()}</p>` : ""}
    <h1>${entityEsc(entityBusinessLabel(name, r))}</h1>
    <div class="roles-toolbar">
      ${entityPanelControlAllowed("detail", "update") && entityPageOperationAllowed(name, "update", "detail") ? `<button type="button" class="command-run-btn entity-edit-control entity-icon-btn" id="entityShowEditBtn" title="Edit" aria-label="Edit">✏️</button>` : ""}
      ${!readOnly && entityPanelControlAllowed("detail", "delete") && entityPageOperationAllowed(name, "delete", "detail") ? `<button type="button" class="command-run-btn entity-edit-control" id="entityShowDeleteBtn">Delete</button>` : ""}
      ${custom.map(([n, o]) => { const blocked = entityBlockedReason(e, r, o); return blocked ? `<button type="button" class="command-run-btn entity-edit-control" disabled title="${entityEsc(blocked)}">${entityEsc(o.label || n)}</button>` : `<button type="button" class="command-run-btn entity-edit-control entity-op-btn" data-op="${entityEsc(n)}">${entityEsc(o.label || n)}</button>`; }).join("")}
      ${semanticActions.map(([n, a]) => `<button type="button" class="command-run-btn entity-edit-control entity-page-action-btn" data-action="${entityEsc(n)}">${entityEsc(a.label || n)}</button>`).join("")}
    </div>
    ${entityLifecycleHtml(e, r)}
    ${fields.join("")}`;
}
function entityWireDetailHeader(doc, name, id) {
  if (!doc.querySelector(".entity-view-head .entity-edit-toggle")) entityWireEditToggle(doc);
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
// Relationship panels used to be a shared tab strip (click a tab, one pane's
// content swaps) — converted to an accordion (each relationship is its own always-present
// <details>, loaded independently), matching Profile's entityProfileSectionHtml pattern below
// rather than introducing a third, different multi-panel convention.
async function entityRenderShow(doc, name, id) {
  const r = await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`), e = entityViewState.model[name];
  const relationships = entityRelationshipPanels(name);
  const sections = relationships.map((child) => entityProfileSectionHtml(child.label, `<div id="entityChildContent-${entityEsc(child.relationship)}" class="muted">Loading…</div>`)).join("");
  doc.innerHTML = `<div class="${entityRootClass()}">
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

// ---- Profile: a record list alongside a detail pane. Every child relationship of the selected
// record is its own expandable <details> section, under the list — all load and stay open at once.
function entityProfileSectionHtml(label, bodyHtml) {
  return `<details class="profile-section" open><summary>${entityEsc(label)}</summary><div>${bodyHtml}</div></details>`;
}
async function entityRenderProfile(doc, name, q, selectedId) {
  let rows = await entityApi(`/data/${encodeURIComponent(name)}`);
  if (q) { const query = q.toLowerCase(); rows = rows.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(query))); }
  const e = entityViewState.model[name], attrs = entityDisplayAttributes(e, "list");
  const [masterSize, detailSize] = entitySplitPanelSizes(), resizable = Boolean(entitySavedPage());
  selectedId = selectedId && rows.some((r) => String(r[e.key]) === String(selectedId)) ? selectedId : rows[0]?.[e.key];
  const rowsHtml = rows.map((r) => `<tr data-id="${entityEsc(r[e.key])}" class="clickable-row ${String(r[e.key]) === String(selectedId) ? "selected" : ""}">${attrs.map((a) => `<td>${entityCellHtml(e, a, r)}</td>`).join("")}</tr>`).join("");
  doc.innerHTML = `
    <div class="${entityRootClass()}">
      <div class="entity-view-head">${entityTitleHtml(name)}<div class="entity-view-head-tools">${entityEditToggleHtml()}${entityViewPickerHtml("profile")}</div></div>
      <div class="roles-toolbar">
        ${entityPanelControlAllowed("list", "search") ? `<input type="search" class="roles-actor-name" style="max-width:260px" id="entityQ" aria-label="Search ${entityEsc(name)}" placeholder="Search ${entityEsc(name)}" value="${entityEsc(q)}">` : ""}
        ${entityPanelControlAllowed("list", "create") && entityPageOperationAllowed(name, "create", "list") ? `<button type="button" class="command-run-btn entity-edit-control entity-icon-btn" id="entityCreateBtn" title="Create ${entityEsc(name)}" aria-label="Create ${entityEsc(name)}">＋</button>` : ""}
      </div>
      <div class="split-view" style="display:grid;grid-template-columns:${resizable ? `minmax(0,${masterSize}fr) 8px minmax(0,${detailSize}fr)` : "minmax(0,1fr) minmax(0,1fr)"};gap:12px">
        <div class="split-list"><p class="muted">${rows.length} records</p><table class="roles-table" style="max-width:none;width:100%"><thead><tr>${attrs.map((a) => `<th>${entityEsc(entityAttrLabel(e, a))}</th>`).join("")}</tr></thead><tbody>${rowsHtml || `<tr><td colspan="${attrs.length}" class="muted">No records</td></tr>`}</tbody></table><div class="profile-children" id="entityProfileChildren"></div></div>
        ${resizable ? `<div class="split-gutter" role="separator" aria-label="Resize List and Detail panels" style="cursor:col-resize;background:var(--border)"></div>` : ""}
        <div class="split-detail profile-view" id="entityProfileDetail">${selectedId ? "" : `<p class="muted">Select a record.</p>`}</div>
      </div>
    </div>`;
  entityWireViewPicker(doc, name);
  entityWireSplitResize(doc);
  doc.querySelector("#entityCreateBtn")?.addEventListener("click", () => entityNavigate({ entity: name, mode: "edit", id: null }));
  entityWireSearch(doc, name, "profile");
  doc.querySelectorAll("tr.clickable-row").forEach((row) => row.addEventListener("click", () => entityNavigate({ entity: name, view: "profile", q, id: row.dataset.id })));
  // The record the Profile selected itself (the first, when none was named) is the one System shows.
  if (selectedId && String(selectedId) !== String(_entityRoute.id ?? "")) setSystemTabRecord(name, selectedId);
  if (selectedId) await entityRenderProfileDetail(doc, name, selectedId);
}
async function entityRenderProfileDetail(doc, name, id) {
  const panel = doc.querySelector("#entityProfileDetail"), childrenPanel = doc.querySelector("#entityProfileChildren");
  if (!panel) return;
  const r = await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`), e = entityViewState.model[name], relationships = entityRelationshipPanels(name);
  const sections = relationships.map((child) => entityProfileSectionHtml(child.label, `<div id="entityChildContent-${entityEsc(child.relationship)}" class="muted">Loading…</div>`)).join("");
  panel.innerHTML = entityDetailHeaderHtml(name, id, r, e, { back: false });
  if (childrenPanel) childrenPanel.innerHTML = sections; else panel.insertAdjacentHTML("beforeend", sections);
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
  contentId ||= "entityChildContent";
  const p = entityViewState.model[parent], child = p.relationships[key], ce = entityViewState.model[child.entity];
  const rows = await entityApi(`/data/${encodeURIComponent(child.entity)}?${encodeURIComponent(child.foreignKey)}=${encodeURIComponent(id)}`);
  const attrs = entityDisplayAttributes(ce, "relation:" + key).filter((a) => a !== child.foreignKey);
  let body = "";
  for (const r of rows) {
    let cells = "";
    for (const a of attrs) { const s = ce.attributes[a]; const v = r[a]; let html; if (s.type === "reference") html = entityCellHtml(ce, a, r); else if (s.type === "date" || s.type === "datetime") html = entityDisplayValue(s, v); else html = entityEsc(v); cells += `<td>${html}</td>`; }
    body += `<tr class="clickable-row entity-child-row" data-entity="${entityEsc(child.entity)}" data-id="${entityEsc(r[ce.key])}">${cells}<td class="entity-edit-control">${entityPanelControlAllowed("relation:" + key, "update") && entityPageOperationAllowed(child.entity, "update", "relation:" + key) ? `<button type="button" class="command-run-btn entity-edit-control entity-icon-btn entity-child-edit-btn" data-id="${entityEsc(r[ce.key])}" title="Edit" aria-label="Edit">✏️</button>` : ""}${entityPanelControlAllowed("relation:" + key, "delete") && entityPageOperationAllowed(child.entity, "delete", "relation:" + key) ? `<button type="button" class="roles-remove-btn entity-edit-control entity-child-remove-btn" data-id="${entityEsc(r[ce.key])}" title="Remove">×</button>` : ""}</td></tr>`;
  }
  const contentEl = doc.querySelector(`#${contentId}`);
  // If the user navigated away while the /data fetch above was in flight, the tab pane this
  // call was rendering into no longer exists — bail out rather than crash on a null element.
  if (!contentEl) return;
  const semanticActions = entityPageActions("relation:" + key);
  contentEl.innerHTML = `<div class="roles-toolbar"><strong>${entityEsc(child.label || key)}</strong><span class="muted">${rows.length} records</span>${entityPanelControlAllowed("relation:" + key, "create") && entityPageOperationAllowed(child.entity, "create", "relation:" + key) ? `<button type="button" class="command-run-btn entity-edit-control entity-icon-btn entity-child-add-btn" title="Add ${entityEsc(child.entity)}" aria-label="Add ${entityEsc(child.entity)}">＋</button>` : ""}${semanticActions.map(([actionName, action]) => `<button type="button" class="command-run-btn entity-edit-control entity-child-page-action-btn" data-action="${entityEsc(actionName)}">${entityEsc(action.label || actionName)}</button>`).join("")}</div>
    <table class="roles-table" style="max-width:none;width:100%"><tr>${attrs.map((a) => `<th>${entityEsc(entityAttrLabel(ce, a))}</th>`).join("")}<th class="entity-edit-control">Actions</th></tr>${body}</table>`;
  contentEl.querySelectorAll(".entity-child-row").forEach((row) => row.addEventListener("click", (event) => {
    if (event.target.closest("button")) return;
    entityNavigate({ entity: row.dataset.entity, id: row.dataset.id, mode: "show" });
  }));
  entityBindRefLinks(contentEl);
  contentEl.querySelector(".entity-child-add-btn")?.addEventListener("click", () => entityRenderChildForm(doc, parent, id, key, undefined, context, contentId));
  contentEl.querySelectorAll(".entity-child-page-action-btn").forEach((btn) => btn.addEventListener("click", () => entityRunPageAction(doc, btn.dataset.action, { entity: parent, id })));
  contentEl.querySelectorAll(".entity-child-edit-btn").forEach((btn) => btn.addEventListener("click", async () => { const record = rows.find((r) => String(r[ce.key]) === btn.dataset.id); entityRenderChildForm(doc, parent, id, key, record, context, contentId); }));
  contentEl.querySelectorAll(".entity-child-remove-btn").forEach((btn) => btn.addEventListener("click", async () => {
    if (!confirm("Remove this related record?")) return;
    await entityApi(`/data/${encodeURIComponent(child.entity)}/${encodeURIComponent(btn.dataset.id)}`, { method: "DELETE" });
    if (context === "profile") await entityRenderChildTab(doc, parent, id, key, context, contentId);
    else await entityRenderShow(doc, parent, id);
  }));
}
async function entityRenderChildForm(doc, parent, parentId, key, record, context, contentId) {
  const child = entityViewState.model[parent].relationships[key], name = child.entity, e = entityViewState.model[name], refs = {};
  for (const [a, s] of Object.entries(e.attributes)) if (s.type === "reference" && a !== child.foreignKey) refs[a] = await entityApi(`/data/${encodeURIComponent(s.entity)}`);
  const attrs = entityEditableAttributes(e).filter((a) => a !== child.foreignKey);
  const fields = await Promise.all(attrs.map((a) => entityFieldHtml(e, a, record || {}, refs)));
  contentId ||= "entityChildContent";
  const contentEl = doc.querySelector(`#${contentId}`);
  if (!contentEl) return; // navigated away while the reference-option/field lookups above were in flight
  contentEl.innerHTML = `<p><a href="#" class="entity-child-form-cancel">← Cancel</a></p><h2>${record ? "Edit" : "Add"} ${entityEsc(name)}</h2><form id="entityChildForm" class="notes-card">${fields.join("")}<button type="submit" class="command-run-btn entity-edit-control">Save</button></form>`;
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
  // A new record may start from values the URL gives (set.<attribute>=…): a use case's wizard
  // carries the records chosen in its earlier steps into the form.
  const given = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith("set.")).map(([k, v]) => [k.slice(4), v]));
  const e = entityViewState.model[name], r = id ? await entityApi(`/data/${encodeURIComponent(name)}/${encodeURIComponent(id)}`) : given, refs = {};
  for (const [a, s] of Object.entries(e.attributes)) if (s.type === "reference") refs[a] = await entityApi(`/data/${encodeURIComponent(s.entity)}`);
  const fields = await Promise.all(entityEditableAttributes(e).map((a) => entityFieldHtml(e, a, r, refs)));
  doc.innerHTML = `<div class="${entityRootClass(true)}"><p><a href="#" class="entity-edit-cancel">← Cancel</a></p><h1>${id ? "Edit" : "Create"} ${entityEsc(name)}</h1><form id="entityForm" class="notes-card">${fields.join("")}<button type="submit" class="command-run-btn entity-edit-control">Save</button></form></div>`;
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
