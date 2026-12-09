// The Entity Data window (entity-data.html), the prototype as the user tries it. On the left, the
// main entities, each with its parts (no capabilities: the prototype is about the data and who uses it),
// the entities under no capability under Other, then the roles, each with the use cases it performs; in
// the middle, the selected entity's records (the Workbench's own entity data view), a data model
// diagram, or a use case walked as a wizard against the live data (views/use-case-walkthrough.js);
// on the right, the selected record's System details (key, audit, history, notes), or the use
// case's steps. Its URL names the project and what is shown (?folder=…&entity=…&view=…&id=…,
// &diagram=…, or &useCase=…), kept current as the user moves, so the window can be reloaded or
// bookmarked; &embed=1 shows only the middle, as the wizard's frame does. The acting user and role
// are the Workbench's (Set user, shared through this origin's storage).
import { init, loadEntityDataView, navigateEntity } from "./views/entity-data-view.js";
import { getJson, loadCurrentUser } from "./services/api-client.js";
import { escapeHtml } from "./services/dom.js";
import { setSystemTabRecord, loadSystemInfo } from "./components/system-tab.js";
import { renderMermaid } from "./components/object-links-mermaid.js";
import { renderUseCase } from "./views/use-case-walkthrough.js";
import "./components/diagram-zoom.js"; // the data model diagrams zoom and pan with the mouse

const params = new URLSearchParams(location.search);
const folder = params.get("folder") || "";
document.body.dataset.projectRoot = folder; // api-client.js names the project on every call from it
if (params.get("embed") === "1") document.body.classList.add("entity-data-embedded");

const list = document.getElementById("entityDataList");
const doc = document.getElementById("doc");
const systemPanel = document.getElementById("systemInfoPanel");
const stepsPanel = document.getElementById("useCaseSteps");
// The right panel: a use case's steps while one is walked, else the System details.
function showSteps(on) { stepsPanel.hidden = !on; systemPanel.hidden = on; if (!on) stepsPanel.innerHTML = ""; }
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
  showSteps(false);
  if (!entityViewLoaded) { entityViewLoaded = true; await loadEntityDataView(entity, opts); }
  else navigateEntity({ entity, id: null, ...opts });
}

// A use case, walked step by step against the live data; its steps are in the right panel.
async function showUseCase(name) {
  setUrl({ useCase: name });
  markActive({ useCase: name });
  setSystemTabRecord(null, null);
  showSteps(true);
  document.title = `${name} · Entity Data`;
  doc.innerHTML = `<p class="muted">Loading…</p>`;
  await renderUseCase(doc, name, { stepsPanel });
}

// A capability's logical data model, rendered as the Workbench renders the page.
async function showDiagram(diagram, group) {
  currentGroup = group || null;
  setUrl({ diagram, group });
  markActive({ diagram });
  showSteps(false);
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

function useCaseLink(name) {
  return `<li><a href="#" data-use-case="${escapeHtml(name)}">${escapeHtml(name)}</a></li>`;
}

function entityLink(name, primary = false) {
  return `<li><a href="#" data-entity="${escapeHtml(name)}"${primary ? ' class="entity-data-primary" title="A main entity"' : ""}>${escapeHtml(model[name]?.label || name)}</a></li>`;
}

function diagramLink(path, group, label) {
  return `<li><a href="#" class="entity-data-diagram" data-diagram="${escapeHtml(path)}" data-group="${escapeHtml(group)}">${escapeHtml(label)}</a></li>`;
}

// A use case's actors name their roles ("Project Coordinator — primary actor."): a role performs
// the use cases whose actors start with its name.
function performs(useCase, role) {
  const wanted = role.toLowerCase();
  return (useCase.actors || []).some((actor) => {
    const text = String(actor).toLowerCase();
    return text === wanted || (text.startsWith(wanted) && !/[a-z0-9]/.test(text[wanted.length]));
  });
}

// The main entities, whatever capability holds them (Method 0.7.0): each in bold (with a ◇ link to its
// logical data model), its parts indented beneath; led by the conceptual data model. Entities under no
// capability (an application with requirements/entities/, or one not placed yet) are under Other.
// Then the roles, each with the use cases it performs; use cases no role performs follow them.
function renderList(capabilities, roles, useCases) {
  // A capability's main entities (the runtime's `mainEntities`; its deprecated `abes` from a runtime before 0.13).
  const groups = (c) => c.mainEntities
    ? c.mainEntities.map((m) => ({ id: m.folder || m.entity, primary: m.entity, entities: [...(m.entity ? [m.entity] : []), ...m.parts], dataModel: m.dataModel }))
    : c.abes || [];
  const abes = capabilities.flatMap(groups).sort((a, b) => (a.primary || a.id).localeCompare(b.primary || b.id));
  const inAbes = new Set(abes.flatMap((a) => a.entities));
  const others = Object.keys(model).filter((n) => !inAbes.has(n)).sort((a, b) => a.localeCompare(b));
  const conceptual = capabilities.map((c) => c.dataModel).find((p) => p && /\/erd\.md$/.test(p));
  const head = conceptual ? `<ul>${diagramLink(conceptual, "conceptual", "◇ Conceptual data model")}</ul>` : "";
  const abeList = abes.length ? `<div class="entity-data-group">Business entities</div><ul>${abes.map((a) => {
    const primary = a.primary && a.entities.includes(a.primary) ? a.primary : null;
    const rest = a.entities.filter((n) => n !== primary);
    const modelLink = a.dataModel ? `<a href="#" class="entity-data-diagram entity-data-abe-model" data-diagram="${escapeHtml(a.dataModel)}" data-group="${escapeHtml(a.id)}" title="${escapeHtml(a.primary || a.id)}: its logical data model" aria-label="${escapeHtml(a.primary || a.id)} logical data model">◇</a>` : "";
    const head = primary
      ? `<div class="entity-data-abe-row"><a href="#" data-entity="${escapeHtml(primary)}" class="entity-data-primary" title="A main entity">${escapeHtml(model[primary]?.label || primary)}</a>${modelLink}</div>`
      : `<div class="entity-data-abe-row"><span class="entity-data-abe-name">${escapeHtml(a.id)}</span>${modelLink}</div>`;
    return `
      <li class="entity-data-abe">${head}${rest.length ? `<ul>${rest.map((n) => entityLink(n)).join("")}</ul>` : ""}</li>`;
  }).join("")}</ul>` : "";
  const rest = others.length ? `<div class="entity-data-group">${abes.length ? "Other" : "Entities"}</div><ul>${others.map((n) => entityLink(n)).join("")}</ul>` : "";

  const names = Object.keys(useCases).sort((a, b) => a.localeCompare(b));
  const performed = new Set();
  const roleList = roles.map((role) => {
    const own = names.filter((n) => performs(useCases[n], role));
    own.forEach((n) => performed.add(n));
    return `
      <li class="entity-data-role">
        <span class="entity-data-role-name">👤 ${escapeHtml(role)}</span>
        ${own.length ? `<ul>${own.map(useCaseLink).join("")}</ul>` : `<p class="entity-data-none">No use cases.</p>`}
      </li>`;
  }).join("");
  const unassigned = names.filter((n) => !performed.has(n));
  const roleSection = roles.length || names.length
    ? `<div class="entity-data-group">Roles</div><ul>${roleList}${unassigned.length ? `
      <li class="entity-data-role">
        <span class="entity-data-role-name">${roles.length ? "No role yet" : "Use cases"}</span>
        <ul>${unassigned.map(useCaseLink).join("")}</ul>
      </li>` : ""}</ul>`
    : "";
  list.innerHTML = head + abeList + rest + roleSection;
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

  let capabilities = [], roles = [], useCases = {};
  try {
    [model, capabilities, roles, useCases] = await Promise.all([
      getJson("/model"),
      getJson("/capabilities").catch(() => []),
      getJson("/roles").then((r) => r?.roles?.actors || []).catch(() => []),
      getJson("/use-cases").catch(() => ({})),
    ]);
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load the model: ${escapeHtml(String(err))}</p>`;
    return;
  }
  renderList(capabilities, roles, useCases);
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
