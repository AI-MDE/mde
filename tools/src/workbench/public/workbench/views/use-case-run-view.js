// Use-case Live view (see views/doc-viewer.js's openLiveView). An executable (JSON) use case:
// collects its declared inputs (entity references as selects populated from live data, enums as
// selects, everything else as text) and runs it through POST /use-cases/:name/run. A Markdown use
// case: a walkthrough of its prose with its invoked entity operations to run (renderWalkthrough).
import { getJson, postJson, projectApiUrl, currentUserRequestHeaders } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { setCurrentPath } from "../services/router.js";
import { loadEntityDataView } from "./entity-data-view.js";

let hideAppHost = () => {};
let setAssistContext = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let applyNavSelection = () => {};
let renderBreadcrumb = () => {};

export function init(deps) {
  ({ hideAppHost, setAssistContext, clearTracePanel, loadFileDetails, applyNavSelection, renderBreadcrumb } = deps);
}

export async function loadUseCaseRunView(name) {
  hideAppHost();
  setCurrentPath(`use-case-run:${name}`);
  document.getElementById("docTitle").textContent = `Run: ${name}`;
  renderBreadcrumb("");
  setAssistContext({ page: "Use case runner", useCase: name });
  clearTracePanel();
  loadFileDetails("", { force: true });
  applyNavSelection();

  const doc = document.getElementById("doc");
  let useCases, model;
  try { [useCases, model] = await Promise.all([getJson("/use-cases"), getJson("/model")]); }
  catch (err) { doc.innerHTML = `<p class="empty-state">Failed to load use case: ${escapeHtml(String(err))}</p>`; return; }
  const uc = useCases[name];
  if (!uc) { doc.innerHTML = `<p class="empty-state">Unknown use case: ${escapeHtml(name)}</p>`; return; }
  if (!uc.steps) { await renderWalkthrough(doc, name, uc, model); return; }

  async function inputFieldHtml(fieldName, spec) {
    if (spec.entity) {
      let rows = [];
      try { rows = await getJson(`/data/${encodeURIComponent(spec.entity)}`); } catch { /* leave empty — the select just won't have options */ }
      const e = model[spec.entity] || {};
      const display = e.display || "name";
      const options = rows.map((r) => `<option value="${escapeHtml(r[e.key])}">${escapeHtml(r._labels?.[display] ?? r[display] ?? r[e.key])}</option>`).join("");
      return `<label class="notes-field-label">${escapeHtml(fieldName)}<select name="${escapeHtml(fieldName)}" class="notes-select" ${spec.required ? "required" : ""}><option value="">Select…</option>${options}</select></label>`;
    }
    if (spec.type === "enum") {
      return `<label class="notes-field-label">${escapeHtml(fieldName)}<select name="${escapeHtml(fieldName)}" class="notes-select" ${spec.required ? "required" : ""}><option value="">Select…</option>${(spec.values || []).map((v) => `<option>${escapeHtml(v)}</option>`).join("")}</select></label>`;
    }
    return `<label class="notes-field-label">${escapeHtml(fieldName)}<input name="${escapeHtml(fieldName)}" class="roles-actor-name"${spec.required ? " required" : ""}></label>`;
  }

  const fields = await Promise.all(Object.entries(uc.inputs || {}).map(([fieldName, spec]) => inputFieldHtml(fieldName, spec)));

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>${escapeHtml(uc.title || name)}</h1>
        <p class="types-view-subtitle">${escapeHtml(uc.actor || "—")}</p>
      </header>
      <p>${escapeHtml(uc.goal || "")}</p>
      <h3>Inputs</h3>
      <form id="ucRunForm" class="notes-card">${fields.join("")}<button type="submit" class="command-run-btn">Run</button></form>
      <h3>Flow</h3>
      ${(uc.steps || []).map((step, i) => `<p>${i + 1}. ${escapeHtml(step.title || (step.invoke ? `Invoke ${step.invoke.operation}` : "Step"))}</p>`).join("")}
      <h3>Outcome</h3>
      <p>${escapeHtml(uc.outcome || "")}</p>
      <div id="ucRunResult"></div>
    </div>`;

  doc.querySelector("#ucRunForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const result = doc.querySelector("#ucRunResult");
    result.innerHTML = `<p class="muted">Running…</p>`;
    try {
      const response = await postJson(`/use-cases/${encodeURIComponent(name)}/run`, input);
      result.innerHTML = `<p><strong>Completed:</strong> ${escapeHtml(response.outcome || "")}</p>`
        + (response.results || []).map((r) => `<p>✓ Step ${escapeHtml(String(r.step))}. ${escapeHtml(r.title)}</p>`).join("");
    } catch (err) {
      result.innerHTML = `<p class="empty-state">Failed: ${escapeHtml(String(err))}</p>`;
    }
  });
}

// ---- Walkthrough: a use case written as a Markdown spec ----
// Its Flow is prose, so it is shown, not run; each of its Invoked Entity Operations is run by the
// user against the live data, in the order the flow needs: Create and Update open the entity's
// form, Read opens its records, a transition runs on a record chosen from those it applies to.
const flat = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

function resolveEntity(model, op) {
  const names = Object.keys(model);
  return names.find((n) => n === op.entity) ?? names.find((n) => flat(n) === flat(op.entity) || flat(n) === flat(op.entityFile)) ?? null;
}
// "Read" is list; "Close" may be split by its target state (closeCompleted, closeCancelled).
function resolveOperations(entity, operation) {
  const ops = entity?.operations || {}, key = flat(operation);
  if (key === "read" || key === "view") return ["list"];
  const exact = Object.keys(ops).find((o) => flat(o) === key);
  if (exact) return [exact];
  return Object.keys(ops).filter((o) => flat(o).startsWith(key));
}
function recordLabel(entity, row) {
  const fields = [].concat(entity.display || "name");
  return fields.map((f) => row._labels?.[f] ?? row[f]).filter(Boolean).join(" ") || String(row[entity.key]);
}

async function renderWalkthrough(doc, name, uc, model) {
  const list = (items) => items?.length ? `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : `<p class="muted">—</p>`;
  const rowsCache = {};
  const rowsOf = async (entityName) => (rowsCache[entityName] ||= await getJson(`/data/${encodeURIComponent(entityName)}`).catch(() => []));

  const cards = [];
  for (const op of uc.operations || []) {
    const entityName = resolveEntity(model, op), entity = entityName && model[entityName];
    const note = op.note ? ` <span class="muted">(${escapeHtml(op.note)})</span>` : "";
    if (!entity) { cards.push(`<div class="uc-op"><strong>${escapeHtml(op.entity)} · ${escapeHtml(op.operation)}</strong>${note}<p class="muted">No entity named ${escapeHtml(op.entity)} in the model.</p></div>`); continue; }
    const resolved = resolveOperations(entity, op.operation);
    if (!resolved.length) { cards.push(`<div class="uc-op"><strong>${escapeHtml(entityName)} · ${escapeHtml(op.operation)}</strong>${note}<p class="muted">${escapeHtml(entityName)} has no operation ${escapeHtml(op.operation)}.</p></div>`); continue; }
    for (const operation of resolved) {
      const spec = entity.operations[operation] || {}, action = spec.action || operation;
      let control;
      if (action === "create") control = `<button type="button" class="command-run-btn" data-uc-open="edit">Create ${escapeHtml(entityName)}</button>`;
      else if (action === "list" || action === "get") control = `<button type="button" class="command-run-btn" data-uc-open="list">Open ${escapeHtml(entityName)}</button>`;
      else {
        const transition = action === "transition" ? entity.transitions?.[spec.transition || operation] : null;
        const rows = (await rowsOf(entityName)).filter((row) => !transition || !entity.stateAttribute || (transition.from || []).includes(row[entity.stateAttribute]));
        const options = rows.map((row) => `<option value="${escapeHtml(row[entity.key])}">${escapeHtml(recordLabel(entity, row))}${entity.stateAttribute ? ` · ${escapeHtml(row[entity.stateAttribute])}` : ""}</option>`).join("");
        const label = action === "update" ? "Edit" : action === "delete" ? "Delete" : (spec.label || operation);
        control = rows.length
          ? `<select class="notes-select" data-uc-record>${options}</select> <button type="button" class="command-run-btn" data-uc-run="${escapeHtml(action)}">${escapeHtml(label)}</button>`
          : `<span class="muted">No ${escapeHtml(entityName)} record ${transition ? `in ${escapeHtml((transition.from || []).join(" or "))}` : "yet"}.</span>`;
      }
      cards.push(`<div class="uc-op" data-entity="${escapeHtml(entityName)}" data-operation="${escapeHtml(operation)}"><strong>${escapeHtml(entityName)} · ${escapeHtml(operation)}</strong>${note}<div class="uc-op-controls">${control}</div><div class="uc-op-result"></div></div>`);
    }
  }

  doc.innerHTML = `
    <div class="types-view uc-walkthrough">
      <header class="types-view-header">
        <h1>${escapeHtml(uc.title || name)}</h1>
        <p class="types-view-subtitle">${escapeHtml((uc.actors || []).join(", ") || "—")}</p>
      </header>
      <p>${escapeHtml(uc.goal || uc.description || "")}</p>
      <h3>Preconditions</h3>${list(uc.preconditions)}
      ${uc.input?.length ? `<h3>Input</h3>${list(uc.input)}` : ""}
      <h3>Flow</h3>
      ${uc.flow?.length ? `<ol>${uc.flow.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>` : `<p class="muted">—</p>`}
      <h3>Operations</h3>
      <p class="muted">Walk the flow by running its operations against the live data, as the current user and role.</p>
      ${cards.join("") || `<p class="muted">The use case lists no Invoked Entity Operations.</p>`}
      ${uc.alternatives?.length ? `<h3>Alternatives</h3>${list(uc.alternatives)}` : ""}
      <h3>Outcome</h3>
      <p>${escapeHtml(uc.outcome || "")}</p>
    </div>`;

  doc.querySelectorAll(".uc-op[data-entity]").forEach((card) => {
    const entityName = card.dataset.entity, operation = card.dataset.operation, result = card.querySelector(".uc-op-result");
    card.querySelector("[data-uc-open]")?.addEventListener("click", (event) => loadEntityDataView(entityName, event.currentTarget.dataset.ucOpen === "edit" ? { mode: "edit" } : {}));
    card.querySelector("[data-uc-run]")?.addEventListener("click", async (event) => {
      const action = event.currentTarget.dataset.ucRun, id = card.querySelector("[data-uc-record]")?.value;
      if (!id) return;
      if (action === "update") { loadEntityDataView(entityName, { mode: "edit", id }); return; }
      try {
        if (action === "delete") {
          if (!confirm(`Delete this ${entityName}?`)) return;
          const res = await fetch(projectApiUrl(`/data/${encodeURIComponent(entityName)}/${encodeURIComponent(id)}`), { method: "DELETE", headers: currentUserRequestHeaders() });
          if (!res.ok) throw new Error(await res.text());
        } else await postJson(`/api/${encodeURIComponent(entityName)}/${encodeURIComponent(operation)}`, { id, data: {} });
        await renderWalkthrough(doc, name, uc, model);
        const again = doc.querySelector(`.uc-op[data-entity="${CSS.escape(entityName)}"][data-operation="${CSS.escape(operation)}"] .uc-op-result`);
        if (again) again.innerHTML = `<p>✓ ${escapeHtml(operation)} done.</p>`;
      } catch (err) {
        result.innerHTML = `<p class="empty-state">Failed: ${escapeHtml(String(err.message || err))}</p>`;
      }
    });
  });
}
