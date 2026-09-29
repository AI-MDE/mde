// Prototype launcher view (GET /api/prototypes, build/rebuild) — extracted from app.js.

import { getJson, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";

let exitDocEdit = () => {};
let persistCurrentView = () => {};
let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let applyNavSelection = () => {};

export function init(deps) {
  ({ exitDocEdit, persistCurrentView, syncBrowserHistory, renderBreadcrumb, clearTracePanel, loadFileDetails, applyNavSelection } = deps);
}

// ---- Prototype launcher --------------------------------------------------

async function loadPrototype(protoId, options = {}) {
  const historyMode = options.historyMode || "push";
  exitDocEdit({ discard: true });
  setCurrentPath(`prototype/${protoId}`);
  persistCurrentView();
  syncBrowserHistory(getCurrentPath(), historyMode);
  document.getElementById("docTitle").textContent = protoId;
  renderBreadcrumb(`prototype/${protoId}/`);
  clearTracePanel();
  loadFileDetails("", { force: true });

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading…</p>`;

  let prototypes;
  try {
    prototypes = await getJson("/api/prototypes");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load prototype info: ${escapeHtml(String(err))}</p>`;
    return;
  }

  let proto = prototypes.find((p) => p.id === protoId);
  if (!proto) {
    doc.innerHTML = `<p class="empty-state">Prototype not found: ${escapeHtml(protoId)}</p>`;
    return;
  }

  if (!proto.built) {
    doc.innerHTML = `<p class="empty-state">Building ${escapeHtml(protoId)}…</p>`;
    try {
      const res = await fetch(projectApiUrl(`/api/prototypes/${encodeURIComponent(protoId)}/build`), { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        proto = { ...proto, built: true };
      } else {
        doc.innerHTML = `<section class="dash-card proto-detail-card"><header class="dash-card-header"><h2 class="dash-card-title">${escapeHtml(protoId)}</h2></header><pre class="proto-output command-output-fail">${escapeHtml(data.output || "Build failed")}</pre></section>`;
        return;
      }
    } catch (err) {
      doc.innerHTML = `<p class="empty-state">Build failed: ${escapeHtml(String(err))}</p>`;
      return;
    }
  }

  doc.innerHTML = renderPrototypeView(proto);
  bindPrototypeActions(doc, proto);
  applyNavSelection();
}

function renderPrototypeView(proto) {
  const builtBadge = proto.built
    ? `<span class="status-ok">✓ built</span>`
    : `<span class="status-missing">○ not built</span>`;
  const openLink = proto.built
    ? `<a href="/prototype/${escapeHtml(proto.plan)}/${escapeHtml(proto.name)}/" target="_blank" class="proto-open-link">Open in browser ↗</a>`
    : `<span class="muted">Build first to open</span>`;

  return `
    <section class="dash-card proto-detail-card">
      <header class="dash-card-header">
        <h2 class="dash-card-title">${escapeHtml(proto.name)}</h2>
        <span class="dash-card-action">${builtBadge}</span>
      </header>
      <div class="dash-subsection">
        <div class="dash-line">${openLink}</div>
      </div>
      <div class="dash-subsection">
        <button class="proto-build-btn command-run-btn" data-proto-id="${escapeHtml(proto.plan)}/${escapeHtml(proto.name)}">
          ${proto.built ? "Rebuild" : "Build"}
        </button>
      </div>
      <pre id="proto-output" class="proto-output"></pre>
    </section>
  `;
}

function bindPrototypeActions(root, proto) {
  const btn = root.querySelector(".proto-build-btn");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const out = root.querySelector("#proto-output");
    btn.disabled = true;
    btn.textContent = "Building…";
    if (out) { out.textContent = "Building…"; out.className = "proto-output"; }
    try {
      const res = await fetch(projectApiUrl(`/api/prototypes/${encodeURIComponent(proto.plan)}/${encodeURIComponent(proto.name)}/build`), { method: "POST" });
      const data = await res.json();
      if (out) {
        out.textContent = data.output || "(no output)";
        out.classList.add(data.ok ? "command-output-ok" : "command-output-fail");
      }
      if (data.ok) loadPrototype(proto.id);  // id = "plan/ui.name"
    } catch (err) {
      if (out) { out.textContent = String(err); out.classList.add("command-output-fail"); }
      btn.disabled = false;
      btn.textContent = proto.built ? "Rebuild" : "Build";
    }
  });
}

export { loadPrototype };
