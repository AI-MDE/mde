// Roles editor (ported from the retired React/Carbon Workbench's roles.js) and Notes editor
// (ported from that same Workbench's notes.js) — both small, self-contained in-app views (not
// new HTML pages) reached via the tree's "roles:"/"notes:" pseudo-leaves rather than their own
// nav entries. A note here is a request/review comment attached to a knowledge target (entity,
// use case, architecture) — a different concept from this Workbench's own page-anchored
// annotations (/api/annotations, element-anchored comments on a rendered page). Two views share
// one module since loadRolesView cross-links to loadNotesView.
import { getJson, postJson, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { setCurrentPath } from "../services/router.js";

let hideAppHost = () => {};
let persistCurrentView = () => {};
let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let applyNavSelection = () => {};
let setDocTabState = () => {};
let loadFile = () => {};

export function init(deps) {
  ({ hideAppHost, persistCurrentView, syncBrowserHistory, renderBreadcrumb, clearTracePanel, loadFileDetails, applyNavSelection, setDocTabState, loadFile } = deps);
}

async function loadRolesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  const path = "roles:";
  const view = setCurrentPath(path);
  persistCurrentView(path);
  syncBrowserHistory(path, historyMode);
  document.getElementById("docTitle").textContent = "Roles";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  let roles = { actors: [] };
  try { roles = (await getJson("/roles", { signal: view.signal })).roles || { actors: [] }; }
  catch (err) { if (!view.isCurrent()) return; doc.innerHTML = `<p class="empty-state">Failed to load roles: ${escapeHtml(String(err))}</p>`; return; }

  if (!view.isCurrent()) return;
  const rowHtml = (name = "") => `<tr><td><input class="roles-actor-name" value="${escapeHtml(name)}" placeholder="Manager"></td><td><button type="button" class="roles-remove-btn" title="Remove">×</button></td></tr>`;
  const wireRow = (row) => row.querySelector(".roles-remove-btn").addEventListener("click", () => row.remove());

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Roles</h1>
        <p class="types-view-subtitle">Business roles that can be selected as the actor on a use case. See <a href="#" id="rolesNotesLink">Notes</a> for requests and review comments on entities/use cases.</p>
      </header>
      <table class="roles-table"><tbody id="rolesEditorBody">${(roles.actors || []).map(rowHtml).join("")}</tbody></table>
      <div class="roles-toolbar">
        <button type="button" class="command-run-btn" id="rolesAddBtn">+ Add Role</button>
        <button type="button" class="command-run-btn" id="rolesSaveBtn">Save</button>
        <span id="rolesStatus" class="muted"></span>
      </div>
    </div>`;

  doc.querySelector("#rolesNotesLink")?.addEventListener("click", (e) => { e.preventDefault(); loadFile("notes:"); });
  doc.querySelectorAll("#rolesEditorBody tr").forEach(wireRow);
  doc.querySelector("#rolesAddBtn").addEventListener("click", () => {
    const body = doc.querySelector("#rolesEditorBody");
    body.insertAdjacentHTML("beforeend", rowHtml());
    wireRow(body.lastElementChild);
  });
  doc.querySelector("#rolesSaveBtn").addEventListener("click", async () => {
    const status = doc.querySelector("#rolesStatus");
    const actors = [...doc.querySelectorAll(".roles-actor-name")].map((x) => x.value.trim()).filter(Boolean);
    if (new Set(actors).size !== actors.length) { status.textContent = "Actor names must be unique."; return; }
    status.textContent = "Saving…";
    try {
      const res = await fetch(projectApiUrl("/roles"), { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ actors }) });
      if (!res.ok) throw new Error(await res.text());
      status.textContent = "Saved.";
    } catch (err) {
      status.textContent = `Save failed: ${String(err)}`;
    }
  });
}

async function loadNotesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  const path = "notes:";
  const view = setCurrentPath(path);
  persistCurrentView(path);
  syncBrowserHistory(path, historyMode);
  document.getElementById("docTitle").textContent = "Notes";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  let notes, model, useCases, architecture;
  try {
    [notes, model, useCases, architecture] = await Promise.all([
      getJson("/notes", { signal: view.signal }),
      getJson("/model", { signal: view.signal }),
      getJson("/use-cases", { signal: view.signal }),
      getJson("/architecture", { signal: view.signal }).then((r) => r.architecture),
    ]);
  } catch (err) {
    if (!view.isCurrent()) return;
    doc.innerHTML = `<p class="empty-state">Failed to load notes: ${escapeHtml(String(err))}</p>`;
    return;
  }

  if (!view.isCurrent()) return;
  function noteTargets() {
    return [
      ...Object.keys(model).map((name) => ["entity:" + name, name]),
      ...Object.entries(useCases).map(([name, u]) => ["use-case:" + name, u.title || name]),
      ...(architecture?.name ? [["architecture:" + architecture.name, architecture.title || architecture.name]] : []),
    ];
  }
  const targetOptionsHtml = (selected = "") => noteTargets().map(([value, label]) =>
    `<option value="${escapeHtml(value)}" ${value === selected ? "selected" : ""}>${escapeHtml(label)} (${escapeHtml(value.split(":")[0])})</option>`).join("");

  function renderNotes() {
    doc.innerHTML = `
      <div class="types-view">
        <header class="types-view-header">
          <h1>Notes</h1>
          <p class="types-view-subtitle">Requests and review comments, kept separate from application knowledge.</p>
        </header>
        <div class="notes-card">
          <h3>Add Note</h3>
          <label class="notes-field-label" for="notesNewTarget">Target</label>
          <select id="notesNewTarget" class="notes-select">${targetOptionsHtml()}</select>
          <label class="notes-field-label" for="notesNewText">Note</label>
          <textarea id="notesNewText" class="notes-textarea" placeholder="Write a note or request a change…"></textarea>
          <button type="button" class="command-run-btn" id="notesAddBtn">Add Note</button>
        </div>
        <h3>All Notes</h3>
        ${notes.length ? notes.map((n) => `
          <div class="notes-card" data-id="${escapeHtml(n.id)}">
            <label class="notes-field-label">Target</label>
            <select class="notes-select notes-target-select">${targetOptionsHtml(n.target)}</select>
            <label class="notes-field-label">Note</label>
            <textarea class="notes-textarea notes-text-input">${escapeHtml(n.text)}</textarea>
            <label class="notes-field-label">Status</label>
            <select class="notes-select notes-status-select">
              <option ${n.status === "Open" ? "selected" : ""}>Open</option>
              <option ${n.status === "Resolved" ? "selected" : ""}>Resolved</option>
            </select>
            <div class="roles-toolbar">
              <button type="button" class="command-run-btn notes-save-btn">Save</button>
              <button type="button" class="command-run-btn notes-delete-btn">Delete</button>
              <span class="muted">Created ${escapeHtml(new Date(n.createdAt).toLocaleString())}</span>
            </div>
          </div>`).join("") : `<p class="empty-state">No notes yet.</p>`}
      </div>`;

    doc.querySelector("#notesAddBtn").addEventListener("click", async () => {
      const target = doc.querySelector("#notesNewTarget").value;
      const text = doc.querySelector("#notesNewText").value.trim();
      if (!text) return;
      try { await postJson("/notes", { target, text }); notes = await getJson("/notes", { signal: view.signal }); renderNotes(); }
      catch (err) { alert(String(err)); }
    });
    doc.querySelectorAll(".notes-card[data-id]").forEach((card) => {
      const id = card.dataset.id;
      card.querySelector(".notes-save-btn").addEventListener("click", async () => {
        const target = card.querySelector(".notes-target-select").value;
        const text = card.querySelector(".notes-text-input").value.trim();
        const status = card.querySelector(".notes-status-select").value;
        if (!text) return;
        try {
          const res = await fetch(projectApiUrl(`/notes/${encodeURIComponent(id)}`), { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ target, text, status }) });
          if (!res.ok) throw new Error(await res.text());
          notes = await getJson("/notes", { signal: view.signal });
          renderNotes();
        } catch (err) { alert(String(err)); }
      });
      card.querySelector(".notes-delete-btn").addEventListener("click", async () => {
        if (!confirm("Delete this note?")) return;
        try {
          const res = await fetch(projectApiUrl(`/notes/${encodeURIComponent(id)}`), { method: "DELETE" });
          if (!res.ok) throw new Error(await res.text());
          notes = await getJson("/notes", { signal: view.signal });
          renderNotes();
        } catch (err) { alert(String(err)); }
      });
    });
  }
  renderNotes();
}

export { loadRolesView, loadNotesView };
