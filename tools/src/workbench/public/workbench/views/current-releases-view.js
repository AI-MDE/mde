// Work-menu "Current" (uncommitted/unpackaged changes, GET /api/vcs/status) and "Releases"
// (git tags, GET/POST /api/releases) views — extracted from app.js.

import { getJson, projectApiUrl } from "../services/api-client.js";
import { escapeHtml, formatIsoDate as _formatIsoDate } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";

let hideAppHost = () => {};
let persistCurrentView = () => {};
let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let setDocTabState = () => {};
let applyNavSelection = () => {};
let bindWorkbenchFileLinks = () => {};
let vcsApiUrl = (suffix = "") => suffix;

export function init(deps) {
  ({ hideAppHost, persistCurrentView, syncBrowserHistory, renderBreadcrumb, clearTracePanel, loadFileDetails, setDocTabState, applyNavSelection, bindWorkbenchFileLinks, vcsApiUrl } = deps);
}

// "Current" (Work tree): the project's uncommitted + not-yet-packaged
// changes, reusing GET /api/vcs/status as-is (routes/vcs.py's existing "Create
// Pull Request Package" status endpoint) — same file-status data already
// shown in the Trace tab's PR-package section, surfaced here as its own
// synthetic view so it's reachable from the Work tree without opening a file
// first.
async function loadCurrentChangesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  setCurrentPath("__current__");
  persistCurrentView(getCurrentPath());
  syncBrowserHistory(getCurrentPath(), historyMode);
  document.getElementById("docTitle").textContent = "Current";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading current changes…</p>`;

  let data;
  try {
    data = await getJson(vcsApiUrl("/status"));
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load current changes: ${escapeHtml(String(err))}</p>`;
    return;
  }

  if (!data.available) {
    doc.innerHTML = `<div class="types-view"><header class="types-view-header"><h1>Current</h1>
      <p class="types-view-subtitle">${escapeHtml(data.error || "Not a git repository.")}</p></header></div>`;
    return;
  }

  const files = data.files || [];
  const since = data.lastPackage
    ? `since last package (${escapeHtml(data.lastPackage.commitHash)})`
    : "since repo start (no package yet)";

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Current</h1>
        <p class="types-view-subtitle">${files.length} changed file(s) ${since} on ${escapeHtml(data.branch || "current branch")}</p>
      </header>
      ${files.length ? `<ul class="current-changes-list">
        ${files.map((f) => `
          <li class="current-changes-item">
            <a href="#" class="trace-artifact-link" data-workbench-file="${escapeHtml(f.path)}">${escapeHtml(f.path)}</a>
            <span class="current-changes-label current-changes-${escapeHtml(f.status || "")}">${escapeHtml(f.label || f.status || "")}</span>
            ${f.alreadyCommitted ? `<span class="current-changes-committed">committed</span>` : ""}
          </li>`).join("")}
      </ul>` : `<p class="empty-state">No changes ${since}.</p>`}
    </div>`;
  bindWorkbenchFileLinks(doc);
}

// "Releases" and "Git Issues" (Work tree) land in a follow-up pass; stubbed
// here so the nav buttons wired above don't error before those are built.
// "Releases" (Work tree): git-tagged commits, reusing the same tag-detection
// machinery the Timeline tab already has server-side (GET /api/releases
// filters routes/timeline.py's _commit_entries down to tagged commits).
// "Add Release" creates a new git tag via POST /api/releases -- a local,
// reversible action (no push), same trust level as the PR-package commit
// endpoint.
async function loadReleasesView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  setCurrentPath("__releases__");
  persistCurrentView(getCurrentPath());
  syncBrowserHistory(getCurrentPath(), historyMode);
  document.getElementById("docTitle").textContent = "Releases";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null });
  applyNavSelection();
  await _renderReleasesList();
}

async function _renderReleasesList() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  doc.innerHTML = `<p class="empty-state">Loading releases…</p>`;
  let data;
  try {
    data = await getJson("/api/releases");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load releases: ${escapeHtml(String(err))}</p>`;
    return;
  }
  const releases = data.releases || [];

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Releases</h1>
        <p class="types-view-subtitle">Git tags on this project, newest first.</p>
      </header>
      <form id="addReleaseForm" class="add-release-form">
        <input id="addReleaseName" placeholder="Tag name, e.g. v1.2.0" required>
        <input id="addReleaseCommit" placeholder="Commit (default: HEAD)">
        <input id="addReleaseMessage" placeholder="Message (optional — creates an annotated tag)">
        <button type="submit">Add Release</button>
      </form>
      <p id="addReleaseError" class="add-release-error" hidden></p>
      ${releases.length ? `<ul class="release-list">
        ${releases.map((r) => {
          const d = r.detail || {};
          const tags = (d.tags || []).map((t) => `<span class="timeline-tag-chip">${escapeHtml(t)}</span>`).join("");
          return `<li class="release-item">
            <div class="release-item-header">${tags}<span class="release-item-hash">${escapeHtml(d.shortHash || "")}</span></div>
            <div class="release-item-title">${escapeHtml(r.title || "")}</div>
            <div class="release-item-meta">${escapeHtml(d.author || "")} · ${escapeHtml(_formatIsoDate(r.at))}</div>
          </li>`;
        }).join("")}
      </ul>` : `<p class="empty-state">No releases (git tags) yet.</p>`}
    </div>`;

  document.getElementById("addReleaseForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const errorEl = document.getElementById("addReleaseError");
    if (errorEl) errorEl.hidden = true;
    const name = document.getElementById("addReleaseName")?.value.trim();
    const commit = document.getElementById("addReleaseCommit")?.value.trim();
    const message = document.getElementById("addReleaseMessage")?.value.trim();
    if (!name) return;
    try {
      const res = await fetch(projectApiUrl("/api/releases"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, commit: commit || undefined, message: message || undefined }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (errorEl) { errorEl.textContent = body.error || "Failed to create release."; errorEl.hidden = false; }
        return;
      }
      await _renderReleasesList();
    } catch (err) {
      if (errorEl) { errorEl.textContent = String(err); errorEl.hidden = false; }
    }
  });
}

export { loadCurrentChangesView, loadReleasesView };
