// Use-case runner — ported from wp's use-case.js. Collects a use case's declared inputs (entity
// references as selects populated from live data, enums as selects, everything else as text)
// and runs it through POST /use-cases/:name/run. This is the [Live] target for a use-case
// document (see views/doc-viewer.js's openLiveView). Single self-contained function, no module-level state.
import { getJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { setCurrentPath } from "../services/router.js";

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
