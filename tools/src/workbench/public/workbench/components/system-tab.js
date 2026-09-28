// Right-panel System tab — corrected against wp's actual SystemTab.js: shows whatever entity
// DATA RECORD is currently selected (Show/Split/Profile view with an id) — its own system
// fields (key, audit created/updated by/at, other Key/System/Audit-purposed attributes), change
// history, and a Notes-to-designer widget for that entity. Nothing else (a document, a use-case
// runner, no selection at all) has anything to show here. System replaces Details (not a second
// tab beside it) for as long as a record is selected — Details (file metadata) has no meaning
// for a data record, and System has no meaning for a plain document, so only one of the two is
// ever shown at a time.
//
// setSystemTabRecord is the one export other code needs: app.js's own extracted
// entity-data-view.js module calls it (as an injected callback, same as setAssistContext) every
// time a record is selected/deselected. It's exported here and re-bound into app.js's own
// module-scope placeholder the same reverse-binding way ai-assist.js's setAssistContext is,
// since app.js's loadViewModules() needs the REAL function before it hands it to entity-data-view.
import { getJson, postJson, patchJson, deleteJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

// setRightTab/loadFileDetails stay owned by app.js (the Details tab / broader right-panel
// tab-switching machinery, not System-specific) — injected here rather than duplicated.
let setRightTab = () => {};

export function init(deps) {
  ({ setRightTab } = deps);
}

let _systemTabRecord = null; // {entityName, id} | null, set by entity data views on select/deselect

export function setSystemTabRecord(entityName, id) {
  const wasSelected = Boolean(_systemTabRecord);
  _systemTabRecord = entityName && id ? { entityName, id } : null;
  const systemTab = document.querySelector('[data-right-tab="system"]');
  const detailsTab = document.querySelector('[data-right-tab="details"]');
  if (!systemTab || !detailsTab) return;
  systemTab.hidden = !_systemTabRecord;
  detailsTab.hidden = Boolean(_systemTabRecord);
  if (_systemTabRecord && !wasSelected) setRightTab("system");
  else if (!_systemTabRecord && wasSelected) setRightTab("details");
  else if (_systemTabRecord) loadSystemInfo(); // switched from one record to another while System was already active
}

const SYSTEM_TAB_PURPOSES = new Set(["key", "system", "audit"]);
const SYSTEM_TAB_AUDIT_FIELDS = new Set(["createdAt", "createdBy", "updatedAt", "updatedBy"]);

export async function loadSystemInfo() {
  const panel = document.getElementById("systemInfoPanel");
  if (!panel) return;
  if (!_systemTabRecord) { panel.innerHTML = `<p class="muted">Select a record to see its system details.</p>`; return; }
  const { entityName, id } = _systemTabRecord;
  panel.innerHTML = `<p class="muted">Loading…</p>`;
  try {
    // System tab is independent of the entity-data-view module (it can be showing while that
    // module was never even loaded, e.g. reached only via [Live] on a use-case) — fetches the
    // entity's schema directly rather than reaching into that module's own cached model state.
    const model = await getJson("/model");
    const e = model?.[entityName];
    let record, history = [];
    try { record = await getJson(`/data/${encodeURIComponent(entityName)}/${encodeURIComponent(id)}`); }
    catch { panel.innerHTML = `<p class="muted">Record not found.</p>`; return; }
    const historyMode = e?.features?.audit?.enabled !== false ? e?.features?.audit?.history : undefined;
    if (historyMode && historyMode !== "none") { try { history = await getJson(`/history/${encodeURIComponent(entityName)}/${encodeURIComponent(id)}`); } catch { history = []; } }
    const otherSystemFields = Object.entries(e?.attributes || {}).filter(([n, s]) => SYSTEM_TAB_PURPOSES.has(String(s.purpose || "").toLowerCase()) && !SYSTEM_TAB_AUDIT_FIELDS.has(n));
    const historyRows = history.slice().reverse().map((ev) => `<tr><td>${escapeHtml(ev.action)}</td><td>${escapeHtml(new Date(ev.at).toLocaleString())}</td><td>${escapeHtml(ev.actor || "System")}</td></tr>`).join("");
    panel.innerHTML = `
      <h3>System</h3>
      <div class="field"><strong>System ID</strong><span>${escapeHtml(record[e.key])}</span></div>
      <div class="field"><strong>Created</strong><span>${record.createdAt ? escapeHtml(new Date(record.createdAt).toLocaleString()) : "Not tracked"}</span></div>
      <div class="field"><strong>Created by</strong><span>${escapeHtml(record.createdBy || "Not tracked")}</span></div>
      <div class="field"><strong>Updated</strong><span>${record.updatedAt ? escapeHtml(new Date(record.updatedAt).toLocaleString()) : "Not tracked"}</span></div>
      <div class="field"><strong>Updated by</strong><span>${escapeHtml(record.updatedBy || "Not tracked")}</span></div>
      ${otherSystemFields.map(([n]) => `<div class="field"><strong>${escapeHtml(n)}</strong><span>${escapeHtml(record[n] ?? "—")}</span></div>`).join("")}
      <h3>History</h3>
      ${history.length ? `<table class="jsonl-table"><tr><th>Action</th><th>Time</th><th>Actor</th></tr>${historyRows}</table>` : `<p class="muted">History is not enabled or no changes have been recorded.</p>`}
      <div id="systemTabNotes"></div>
    `;
    renderSystemTabNotes(entityName);
  } catch (err) {
    panel.innerHTML = `<p class="empty-state">Failed to load system info: ${escapeHtml(String(err))}</p>`;
  }
}

// Notes-to-designer widget (target = "entity:<Name>", same annotation store the Notes view's
// full-page browser reads — this is just an embedded, entity-scoped slice of it).
async function renderSystemTabNotes(entityName) {
  const host = document.getElementById("systemTabNotes");
  if (!host) return;
  const target = "entity:" + entityName;
  const reload = async () => {
    const notes = await getJson(`/notes?target=${encodeURIComponent(target)}`);
    host.innerHTML = `
      <h3>Notes to Designer</h3>
      <div class="notes-card">
        <textarea id="systemTabNoteInput" class="notes-textarea" placeholder="Write a note or request a change…"></textarea>
        <div class="notes-toolbar"><button type="button" class="command-run-btn" id="systemTabNoteAdd">Add Note</button></div>
      </div>
      ${notes.length ? notes.map((note) => `
        <div class="notes-card" data-note-id="${escapeHtml(note.id)}">
          <textarea class="notes-textarea" ${note.status === "Resolved" ? "disabled" : ""}>${escapeHtml(note.text)}</textarea>
          <div class="notes-toolbar">
            <small class="muted">${escapeHtml(note.status)} · ${escapeHtml(new Date(note.createdAt).toLocaleString())}</small>
            ${note.status === "Open" ? `<button type="button" class="command-run-btn" data-note-save="${escapeHtml(note.id)}">Save</button>` : ""}
            <button type="button" class="roles-remove-btn" data-note-delete="${escapeHtml(note.id)}">Delete</button>
            ${note.status === "Open" ? `<button type="button" class="command-run-btn" data-note-resolve="${escapeHtml(note.id)}">Resolve</button>` : ""}
          </div>
        </div>`).join("") : `<p class="muted">No notes yet.</p>`}
    `;
    host.querySelector("#systemTabNoteAdd")?.addEventListener("click", async () => {
      const text = host.querySelector("#systemTabNoteInput").value.trim();
      if (!text) return;
      await postJson("/notes", { target, text });
      reload();
    });
    host.querySelectorAll("[data-note-save]").forEach((btn) => btn.addEventListener("click", async () => {
      const text = btn.closest("[data-note-id]").querySelector("textarea").value.trim();
      if (!text) return;
      await patchJson(`/notes/${encodeURIComponent(btn.dataset.noteSave)}`, { text });
      reload();
    }));
    host.querySelectorAll("[data-note-delete]").forEach((btn) => btn.addEventListener("click", async () => {
      if (!confirm("Delete this note?")) return;
      await deleteJson(`/notes/${encodeURIComponent(btn.dataset.noteDelete)}`);
      reload();
    }));
    host.querySelectorAll("[data-note-resolve]").forEach((btn) => btn.addEventListener("click", async () => {
      const text = btn.closest("[data-note-id]").querySelector("textarea").value.trim();
      await patchJson(`/notes/${encodeURIComponent(btn.dataset.noteResolve)}`, { status: "Resolved", ...(text ? { text } : {}) });
      reload();
    }));
  };
  await reload();
}
