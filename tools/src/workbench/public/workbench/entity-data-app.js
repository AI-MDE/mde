// The Entity Data window (entity-data.html). On the left, the project's entities grouped by
// capability, each group led by its logical data model; in the middle, the selected entity's
// records (the Workbench's own entity data view) or the data model diagram; on the right, the
// selected record's System details (key, audit, history, notes). Each capability also lists its use
// cases: one opens its walkthrough against the live data (views/use-case-walkthrough.js).
// Its URL names the project and what is shown (?folder=…&entity=…&view=…&id=…, &diagram=…, or &useCase=…),
// kept current as the user moves, so the window can be reloaded or bookmarked. The acting user
// and role are the Workbench's (Set user, shared through this origin's storage).
import { init, loadEntityDataView, navigateEntity } from "./views/entity-data-view.js";
import { getJson, loadCurrentUser } from "./services/api-client.js";
import { escapeHtml } from "./services/dom.js";
import { setSystemTabRecord, loadSystemInfo } from "./components/system-tab.js";
import { renderMermaid } from "./components/object-links-mermaid.js";
import { renderUseCase } from "./views/use-case-walkthrough.js";

const params = new URLSearchParams(location.search);
const folder = params.get("folder") || "";
document.body.dataset.projectRoot = folder; // api-client.js names the project on every call from it

const list = document.getElementById("entityDataList");
const doc = document.getElementById("doc");
let model = {};
let entityViewLoaded = false;

function markActive({ entity = null, diagram = null, useCase = null }) {
  list.querySelectorAll("a[data-entity], a[data-diagram], a[data-use-case]").forEach((a) => {
    const active = entity ? a.dataset.entity === entity : diagram ? a.dataset.diagram === diagram && a.dataset.group === currentGroup : useCase ? a.dataset.useCase === useCase : false;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}
let currentGroup = null; // the capability whose data model link was clicked (several may share erd.md)

function setUrl(values) {
  const url = new URL(location.href);
  for (const key of ["entity", "view", "id", "mode", "diagram", "group", "useCase"]) {
    if (values[key]) url.searchParams.set(key, values[key]); else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history.replaceState(null, "", url);
}

// The entity view reports every move: the URL and the list follow it.
function onRoute(route) {
  setUrl({ entity: route.entity, view: route.view, id: route.id, mode: route.mode });
  document.title = `${route.entity} · Entity Data`;
  markActive({ entity: route.entity });
}

async function showEntity(entity, opts = {}) {
  if (!entityViewLoaded) { entityViewLoaded = true; await loadEntityDataView(entity, opts); }
  else navigateEntity({ entity, id: null, ...opts });
}

// A use case, walked against the live data; its operations open their entities here.
async function showUseCase(name) {
  setUrl({ useCase: name });
  markActive({ useCase: name });
  setSystemTabRecord(null, null); loadSystemInfo();
  document.title = `${name} · Entity Data`;
  doc.innerHTML = `<p class="muted">Loading…</p>`;
  await renderUseCase(doc, name, { openEntity: (entity, opts) => showEntity(entity, opts) });
}

// A capability's logical data model, rendered as the Workbench renders the page.
async function showDiagram(diagram, group) {
  currentGroup = group || null;
  setUrl({ diagram, group });
  markActive({ diagram });
  setSystemTabRecord(null, null); loadSystemInfo();
  doc.innerHTML = `<p class="muted">Loading…</p>`;
  try {
    const file = await getJson(`/api/file?path=${encodeURIComponent(diagram)}`);
    doc.innerHTML = file.html || `<p class="empty-state">This page is empty.</p>`;
    document.title = `${file.title || "Logical data model"} · Entity Data`;
    renderMermaid(doc);
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Could not open ${escapeHtml(diagram)}: ${escapeHtml(String(err))}</p>`;
  }
}

function useCaseLinks(names) {
  return names?.length ? `<li class="entity-data-use-cases"><span class="entity-data-use-cases-name">▶ Use cases</span><ul>${names.map((n) => `<li><a href="#" data-use-case="${escapeHtml(n)}">${escapeHtml(n)}</a></li>`).join("")}</ul></li>` : "";
}

function entityLink(name, primary = false) {
  return `<li><a href="#" data-entity="${escapeHtml(name)}"${primary ? ' class="entity-data-primary" title="Primary Entity"' : ""}>${escapeHtml(model[name]?.label || name)}</a></li>`;
}

// Entities grouped by the capabilities that name them (an entity may be in several); any entity
// no capability names is listed under Other. With no capabilities, one plain list.
function diagramLink(path, group, label) {
  return `<li><a href="#" class="entity-data-diagram" data-diagram="${escapeHtml(path)}" data-group="${escapeHtml(group)}">${escapeHtml(label)}</a></li>`;
}

// Entities grouped by capability. A capability with ABEs lists each ABE under its name, linking its
// own logical data model, its Primary Entity first (in bold), and the conceptual data model (the
// ABEs and how they relate) leads the list. A capability without ABEs (an application from before
// them) lists its entities, led by its data model. Entities no capability names are under Other.
function renderList(capabilities) {
  const named = new Set(capabilities.flatMap((c) => c.entities));
  const others = Object.keys(model).filter((n) => !named.has(n)).sort((a, b) => a.localeCompare(b));
  const withAbes = capabilities.some((c) => c.abes?.length);
  // The conceptual model is erd.md: a capability without its own erd-<capability>.md points at it.
  const conceptual = withAbes ? capabilities.map((c) => c.dataModel).find((p) => p && /\/erd\.md$/.test(p)) : null;
  const head = conceptual ? `<ul>${diagramLink(conceptual, "conceptual", "◇ Conceptual data model")}</ul>` : "";
  const groups = capabilities.filter((c) => c.entities.length || c.dataModel || c.useCases?.length).map((c) => {
    const abes = c.abes || [];
    const inAbes = new Set(abes.flatMap((a) => a.entities));
    const body = abes.length
      ? abes.map((a) => `
        <li class="entity-data-abe">
          ${a.dataModel ? `<a href="#" class="entity-data-diagram entity-data-abe-name" data-diagram="${escapeHtml(a.dataModel)}" data-group="${escapeHtml(a.id)}" title="${escapeHtml(a.id)}: its logical data model">🧱 ${escapeHtml(a.primary || a.id)}</a>` : `<span class="entity-data-abe-name">🧱 ${escapeHtml(a.primary || a.id)}</span>`}
          <ul>${a.entities.map((n) => entityLink(n, n === a.primary)).join("")}</ul>
        </li>`).join("") + c.entities.filter((n) => !inAbes.has(n)).map((n) => entityLink(n)).join("")
      : (c.dataModel ? diagramLink(c.dataModel, c.id, "◇ Logical data model") : "") + c.entities.map((n) => entityLink(n)).join("");
    return `
    <div class="entity-data-group" title="${escapeHtml(c.description)}">${escapeHtml(c.title)}</div>
    <ul>${body}${useCaseLinks(c.useCases)}</ul>`;
  }).join("");
  const rest = others.length ? `${capabilities.length ? `<div class="entity-data-group">Other</div>` : `<div class="entity-data-group">Entities</div>`}<ul>${others.map((n) => entityLink(n)).join("")}</ul>` : "";
  list.innerHTML = head + groups + rest;
}

function showUser() {
  const user = loadCurrentUser();
  const who = user.role ? `${user.name ? `${user.name} · ` : ""}${user.role}` : "no user set";
  document.getElementById("entityDataUser").textContent = `Acting as ${who}${user.bypassAuthorization ? " (bypass)" : ""}`;
}

async function start() {
  document.getElementById("entityDataProject").textContent = folder.split(/[\\/]/).filter(Boolean).pop() || "";
  showUser();
  window.addEventListener("storage", showUser); // Set user changed in the Workbench
  // The record on screen drives the System panel (the Workbench's own System tab, without its tabs).
  init({ onRoute, setSystemTabRecord: (entity, id) => { setSystemTabRecord(entity, id); loadSystemInfo(); } });

  let capabilities = [];
  try {
    [model, capabilities] = await Promise.all([getJson("/model"), getJson("/capabilities").catch(() => [])]);
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load the model: ${escapeHtml(String(err))}</p>`;
    return;
  }
  renderList(capabilities);
  list.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-entity], a[data-diagram], a[data-use-case]");
    if (!link) return;
    event.preventDefault();
    if (link.dataset.diagram) showDiagram(link.dataset.diagram, link.dataset.group);
    else if (link.dataset.useCase) showUseCase(link.dataset.useCase);
    else showEntity(link.dataset.entity);
  });

  if (params.get("diagram")) { await showDiagram(params.get("diagram"), params.get("group")); return; }
  if (params.get("useCase")) { await showUseCase(params.get("useCase")); return; }
  const entity = params.get("entity");
  const first = entity && model[entity] ? entity : Object.keys(model).sort((a, b) => a.localeCompare(b))[0];
  if (!first) { doc.innerHTML = `<p class="empty-state">This project has no entities.</p>`; return; }
  await showEntity(first, { view: params.get("view") || undefined, id: params.get("id") || undefined, mode: params.get("mode") || undefined });
}

start();
