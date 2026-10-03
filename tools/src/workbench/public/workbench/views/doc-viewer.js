// Document panel — extracted from app.js: loadFile() rendering into #doc, the breadcrumb, the
// in-place markdown editor, [Live]/Definition toggle, file history, in-doc link binding, the
// table of contents, the {{agent:panel}} launcher, and the (currently uncalled) rule-category list.

import { getJson, putJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";

let loadRolesView = async () => {};
let loadNotesView = async () => {};
let closeGuidePanel = () => {};
let setSystemTabRecord = () => {};
let persistCurrentView = () => {};
let syncBrowserHistory = () => {};
let hideAppHost = () => {};
let setAssistContext = () => {};
let bindKnownObjectLinks = () => {};
let renderMermaid = () => {};
let renderPanelInventory = async () => {};
let impactDetailForPath = () => null;
let renderImpactDiffPreview = () => null;
let loadFileDetails = () => {};
let applyNavSelection = () => {};
let normalizeNavPath = (p) => p;
let loadEntityDataView = async () => {};
let loadUseCaseRunView = async () => {};

export function init(deps) {
  ({ loadRolesView, loadNotesView, closeGuidePanel, setSystemTabRecord, persistCurrentView, syncBrowserHistory, hideAppHost, setAssistContext, bindKnownObjectLinks, renderMermaid, renderPanelInventory, impactDetailForPath, renderImpactDiffPreview, loadFileDetails, applyNavSelection, normalizeNavPath, loadEntityDataView, loadUseCaseRunView } = deps);
}

// "Execute Here" agent launcher ({{agent:panel}} in views/work.md): the AI
// agent is invoked only through its own CLI (claude/codex), never through
// the Workbench's own /api/* surface — that surface exists for the
// Workbench's browser frontend, not to mediate an agent run. Clicking
// Launch makes exactly one POST to /api/agent/launch, whose entire job is
// opening a real terminal window running the CLI; the Workbench takes no
// further part once that window exists — no streamed output, no run status,
// nothing to reconcile on reload, because the Workbench never has that
// information to begin with. The panel only exists in the DOM while the
// Work view's {{agent:panel}} block is the current page — this function is
// a safe no-op when it isn't (elements simply absent).
async function launchAgentPanel() {
  const select = document.getElementById("agentPanelSelect");
  const promptEl = document.getElementById("agentPanelPrompt");
  const status = document.getElementById("agentPanelStatus");
  const prompt = (promptEl?.value || "").trim();
  if (!prompt) return;
  if (status) { status.hidden = false; status.textContent = "Opening terminal…"; }
  try {
    await postJson("/api/agent/launch", { agent: select?.value || "claude", prompt });
    if (status) status.textContent = "Opened in a new terminal window.";
  } catch (err) {
    if (status) status.textContent = `Failed to open terminal: ${err}`;
  }
}

// {{agent:panel}} is re-injected fresh into #doc on every loadFile render (it
// is server-rendered markup, not a persistent DOM node), so its Launch
// button needs a click listener rebound each time — same pattern as
// bindWorkbenchFileLinks/bindKnownObjectLinks for the same reason.
function bindAgentPanel(root) {
  const runBtn = root.querySelector("#agentPanelRun");
  if (!runBtn) return;
  runBtn.addEventListener("click", launchAgentPanel);
}

// Per-file traceability, computed live from the files themselves — no
// generated manifest involved. "Derives from" is this file's own outgoing
// markdown [text](href) links to other spec/design files; "Referenced by"
// (rendered separately, see loadReferencedBy) is the reverse direction.
// Both come from /api/references, backed by self.markdown_links built while
// walking the project tree.
const _docTabState = {
  path: null,     // current file path
  hasTrace: false, // right trace panel visible only when true
};
// Setter for view modules that need to reset _docTabState without owning it directly (e.g.
// views/roles-notes-view.js) — merges the given fields onto the existing object rather than
// replacing it, so any field a caller doesn't mention (like hasTrace) is left alone.
function setDocTabState(fields) { Object.assign(_docTabState, fields); }

function clearTracePanel() {
  const traceSection = document.getElementById("trace-section");
  const tracePanel = document.getElementById("tracePanel");
  if (traceSection) traceSection.hidden = true;
  if (tracePanel) tracePanel.innerHTML = "";
}

// Renders the doc-toolbar's path display as a breadcrumb trail (Home / App /
// Entities / client) instead of flat path text. A real file path splits on
// "/" with the filename's extension stripped for its own crumb; a synthetic
// view label (e.g. "app/", "plans/<id>/") is shown as a single trailing
// crumb since it isn't a real filesystem path to split. Ancestor segments
// are NOT currently clickable — there is no existing path->tree-node lookup
// to reveal a folder in the left tree from a raw path string (tree views
// are keyed by node label via currentTreeViews, not by path); this can be
// added once such a mapping exists, without changing this function's shape.
function renderBreadcrumb(path) {
  const el = document.getElementById("docBreadcrumb");
  if (!el) return;
  const clean = String(path || "").replace(/\/+$/, "");
  if (!clean) {
    el.innerHTML = "";
    return;
  }
  const parts = clean.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const lastCrumb = last.replace(/\.[a-zA-Z0-9]+$/, "");
  const ancestors = parts.slice(0, -1);
  const crumbs = ancestors.map((seg) => `<span class="breadcrumb-segment">${escapeHtml(seg)}</span>`);
  if (lastCrumb) {
    crumbs.push(`<span class="breadcrumb-segment breadcrumb-current">${escapeHtml(lastCrumb)}</span>`);
  }
  el.innerHTML = crumbs.join(`<span class="breadcrumb-sep" aria-hidden="true">/</span>`);
}

// Simple in-place markdown editing: raw text of the currently loaded file
// (from GET /api/file's "raw" field) plus whether it's a markdown file, so
// the Edit toggle knows whether to show itself and what to put in the
// textarea. Reset on every loadFile navigation, and exited (without saving)
// whenever the user navigates away mid-edit.
let _docEditState = { path: null, raw: "", editable: false, editing: false };

// Bumped at the start of every loadFile() call; each call captures its own token and checks it
// again after the await. Two clicks in quick succession (employee, then skill, before the first
// request has resolved) used to both run to completion in whatever order their network requests
// happened to settle — so a slow FIRST request's error (or stale success) could land and overwrite
// the doc panel AFTER a fast second request had already rendered correctly, leaving the tree
// highlight (set by the second, real load) pointing at one file while the doc panel/toolbar showed
// another. Only the call whose token is still current is allowed to touch the DOM.


let renderedDocument = null;

async function loadFile(path, options = {}) {
  // The tree's "roles:" pseudo-leaf (see /api/tree's dynamic-source nodes) has its own real
  // editor view, not a document to render — redirect here rather than in every caller, so
  // clicking it from the tree, a search result, or any other loadFile() call site all land on
  // the same editable form instead of /api/file's raw-JSON fallback for the "roles" type.
  if (path === "roles:") { await loadRolesView(options); return; }
  if (path === "notes:") { await loadNotesView(options); return; }

  closeGuidePanel();   // navigating away → no Guide panel shown
  setSystemTabRecord(null, null); // leaving entity data (if we were there) — System tab is record-scoped
  exitDocEdit({ discard: true }); // before the await below, not just via hideAppHost() after it
  const historyMode = options.historyMode || "push";
  const view = setCurrentPath(path);
  view.canReload = () => !_docEditState.editing;
  persistCurrentView();
  syncBrowserHistory(getCurrentPath(), historyMode);
  let data;
  try {
    data = await getJson(`/api/file?path=${encodeURIComponent(path)}`, { signal: view.signal });
  } catch (err) {
    if (!view.isCurrent()) return; // superseded by a later loadFile() while this was in flight
    // A stale/broken path (e.g. an old annotation's pagePath pointing at a file/folder that no
    // longer exists — the server's own path-safety guard 400s a "../" escape, a moved/renamed
    // file 404s) used to leave this uncaught: currentPath/the URL had already been updated above,
    // then the rejection propagated silently out of whatever called loadFile() (a click handler
    // with no catch of its own), so the click looked like it did nothing at all — no error, no
    // content change, the document panel just stayed on whatever it showed before. Show the
    // failure in the doc panel itself instead, the same way this function already does below for
    // other failure paths, so a bad annotation/link is visibly broken rather than silently inert.
    // Also reset the same right-panel/header state the success path below owns (Live/Definition
    // button, trace panel, annotations) — previously left showing the PREVIOUS file's state, since
    // this early return skipped every line that normally clears them.
    hideAppHost();
    const docTitleEl = document.getElementById("docTitle");
    if (docTitleEl) docTitleEl.textContent = "Could not open file";
    const doc = document.getElementById("doc");
    if (doc) doc.innerHTML = `<p class="empty-state">Could not open “${escapeHtml(path)}”: ${escapeHtml(String(err.message || err))}</p>`;
    const liveBtn = document.getElementById("docLiveBtn");
    if (liveBtn) { liveBtn.hidden = true; liveBtn.onclick = null; }
    renderBreadcrumb("");
    _docTabState.path = path;
    _docTabState.hasTrace = false;
    clearTracePanel();
    loadFileDetails(null, { force: true });
    applyNavSelection();
    return;
  }
  if (!view.isCurrent()) return; // superseded by a later loadFile() while this was in flight
  const doc = document.getElementById("doc");
  const signature = JSON.stringify([data, impactDetailForPath(path)]);
  // Rebuild notifications also arrive for unrelated files. Keep live diagrams, embedded
  // panels, selection and scroll intact when the server rendered the same document.
  if (renderedDocument?.path === path && renderedDocument.signature === signature
      && renderedDocument.node === doc.firstChild) {
    _docEditState.version = data.version;
    loadFileHistory(path);
    loadFileDetails(path, { force: true });
    applyNavSelection();
    return;
  }
  hideAppHost();  // leaving the App view → hide (not destroy) the live-app iframe
  // Markdown files with a spec-header (icon + type + ID) show it as the
  // page's actual first line, in the toolbar itself, above the path.
  const docTitleEl = document.getElementById("docTitle");
  if (data.hasSpecHeader && data.specHeaderHtml) {
    docTitleEl.innerHTML = data.specHeaderHtml;
  } else {
    docTitleEl.textContent = data.title || path;
  }
  renderBreadcrumb(data.path);
  setAssistContext({ page: "File", path: data.path, artifactType: data.artifactType, artifactName: data.artifactName });
  doc.innerHTML = data.html;
  bindKnownObjectLinks(doc);
  bindWorkbenchFileLinks(doc);
  bindMarkdownRelativeLinks(doc, path);
  bindAnchorLinks(doc);
  renderDocToc(doc);
  renderMermaid(doc);
  renderPanelInventory(doc, path);
  bindAgentPanel(doc);
  const impactDiff = renderImpactDiffPreview(impactDetailForPath(path), { panel: true });
  if (impactDiff) doc.prepend(impactDiff);
  renderedDocument = { path, signature, node: doc.firstChild };

  _docEditState = { path, raw: data.raw || "", version: data.version, editable: data.mode === "markdown", editing: false };
  document.getElementById("docEditToggle").hidden = !_docEditState.editable;

  // [Live] header button (entity -> instance records, use-case -> the runner) — entity and
  // use-case only. Other artifact types now also get the icon/type-badge/metamodel-link header
  // (any frontmatter- or JSON-typed document with a registered viewer — role, page, capability,
  // etc.), but that's a document-formatting concern, separate from whether a "live" counterpart
  // exists to switch to; page's live view is only partially wired and nothing else has one at
  // all, so this stays an explicit allowlist rather than "any type /api/file recognized".
  const liveBtn = document.getElementById("docLiveBtn");
  if (liveBtn) {
    if ((data.artifactType === "entity" || data.artifactType === "use-case") && data.artifactName) {
      liveBtn.hidden = false;
      setDocLiveButtonMode("definition", data.artifactType, data.artifactName, path);
    } else {
      liveBtn.hidden = true;
      liveBtn.onclick = null;
    }
  }

  // Per-file traceability appears in the right panel for any markdown file —
  // computed live from that file's own [text](href) links, both directions.
  _docTabState.path = path;
  clearTracePanel();
  const hasTrace = path.toLowerCase().endsWith(".md") || path.toLowerCase().endsWith(".markdown");
  _docTabState.hasTrace = hasTrace;
  loadFileHistory(path);
  loadFileDetails(path, { force: true });
  applyNavSelection();
}

// [Live] header button: toggles the doc panel between an artifact's DEFINITION (the spec/schema
// document loadFile() just rendered) and its LIVE counterpart (entity -> instance-data grid,
// views/entity-data-view.js; use-case -> the runner, views/use-case-run-view.js). Both view
// modules' own header comments describe reaching them through this function, and
// entity-data-view.js/use-case-run-view.js were already fully built as self-contained "load this
// into #doc" functions (same shape as loadFile) — this was the missing piece actually wiring the
// button to them; see this file's own history for why it was calling an undefined function
// (setDocLiveButtonMode) before this.
function openLiveView(artifactType, artifactName, definitionPath) {
  if (artifactType === "entity") loadEntityDataView(artifactName);
  else if (artifactType === "use-case") loadUseCaseRunView(artifactName);
  setDocLiveButtonMode("live", artifactType, artifactName, definitionPath);
}

function setDocLiveButtonMode(mode, artifactType, artifactName, definitionPath) {
  const liveBtn = document.getElementById("docLiveBtn");
  if (!liveBtn) return;
  if (mode === "live") {
    liveBtn.textContent = "📄 Definition";
    liveBtn.title = "Back to the definition (spec/schema) document";
    liveBtn.onclick = () => loadFile(definitionPath);
  } else {
    liveBtn.textContent = "⚡ Live";
    liveBtn.title = "Open the live version of this artifact";
    liveBtn.onclick = () => openLiveView(artifactType, artifactName, definitionPath);
  }
}

// Swap the rendered #doc article for a raw-text #docEditor textarea. Only
// ever entered for the file currently loaded (loadFile resets/exits this on
// every navigation), so there's no cross-file leakage to guard against here.
function enterDocEdit() {
  if (!_docEditState.editable || _docEditState.editing) return;
  _docEditState.editing = true;
  const editor = document.getElementById("docEditor");
  editor.value = _docEditState.raw;
  editor.hidden = false;
  document.getElementById("doc").hidden = true;
  document.getElementById("docEditToggle").hidden = true;
  document.getElementById("docEditSave").hidden = false;
  document.getElementById("docEditCancel").hidden = false;
  editor.focus();
}

// discard: true drops any unsaved textarea edits (navigating away, or an
// explicit Cancel). Also the safe no-op path when not currently editing —
// loadFile calls this unconditionally on every navigation.
function exitDocEdit({ discard } = {}) {
  if (!_docEditState.editing) return;
  if (!discard) return; // Save calls this only after a successful write
  _docEditState.editing = false;
  document.getElementById("docEditor").hidden = true;
  document.getElementById("doc").hidden = false;
  document.getElementById("docEditToggle").hidden = !_docEditState.editable;
  document.getElementById("docEditSave").hidden = true;
  document.getElementById("docEditCancel").hidden = true;
}

// Overwrites unconditionally — no staleness check against what's on disk
// now vs. when editing started. Simplest behavior for a low-concurrency,
// single-user Workbench session; a concurrent external edit is silently
// lost. Re-renders from the response rather than re-fetching, and updates
// _docEditState.raw so re-entering Edit without navigating shows the saved
// text, not the pre-save text.
async function saveDocEdit() {
  const path = _docEditState.path;
  const content = document.getElementById("docEditor").value;
  const saveBtn = document.getElementById("docEditSave");
  saveBtn.disabled = true;
  try {
    const editing = _docEditState;
    const data = await putJson(`/api/file?path=${encodeURIComponent(path)}`, { content, version: editing.version });
    // The write already succeeded even if the user navigated away mid-save —
    // only the redundant re-render of a no-longer-shown doc is skipped.
    // Editing state for THIS path is still cleared either way, so a stale
    // textarea can't linger open over whatever the user navigated to.
    if (_docEditState === editing && getCurrentPath() === path) {
      _docEditState.raw = content;
      _docEditState.version = data.version;
      const doc = document.getElementById("doc");
      doc.innerHTML = data.html;
      bindKnownObjectLinks(doc);
      bindWorkbenchFileLinks(doc);
      bindAnchorLinks(doc);
      renderDocToc(doc);
      renderMermaid(doc);
      renderPanelInventory(doc, path);
    }
    if (_docEditState === editing) exitDocEdit({ discard: true });
  } catch (err) {
    alert(`Save failed: ${err}`);
  } finally {
    saveBtn.disabled = false;
  }
}

// Git history for the selected file, shown in the Trace tab.
let historyPath = null;
let historyToken = 0;
async function loadFileHistory(path) {
  const section = document.getElementById("history-section");
  const list = document.getElementById("historyList");
  if (!section || !list) return;
  const token = ++historyToken;
  if (historyPath !== path) {
    list.innerHTML = `<li class="history-loading">Loading history…</li>`;
    section.hidden = false;
  }
  historyPath = path;
  let data;
  try {
    data = await getJson(`/api/file/history?path=${encodeURIComponent(path)}`);
  } catch (err) {
    if (token !== historyToken || getCurrentPath() !== path) return;
    list.innerHTML = `<li class="history-empty">History unavailable: ${escapeHtml(String(err))}</li>`;
    return;
  }
  if (token !== historyToken || getCurrentPath() !== path) return;
  const commits = (data && data.commits) || [];
  if (!commits.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const html = commits.map((c) => `
    <li class="history-row">
      <span class="history-meta">
        <code class="history-hash">${escapeHtml(c.hash || "")}</code>
        <span class="history-date">${escapeHtml(c.date || "")}</span>
        <span class="history-author">${escapeHtml(c.author || "")}</span>
      </span>
      <span class="history-subject">${escapeHtml(c.subject || "")}</span>
    </li>`).join("");
  if (list.innerHTML !== html) list.innerHTML = html;
}

function bindWorkbenchFileLinks(root) {
  root.querySelectorAll("[data-workbench-file]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      loadFile(a.dataset.workbenchFile);
    });
  });
}

// markdownToHtml() (markdown.js) now renders [label](url) as a plain <a href="...">, with no
// idea what file it was rendered from — that's a pure string-to-string renderer with no path
// context. A relative link like "rules/allocation-cap.md" only means something resolved against
// the CURRENT document's own directory (specs/requirements/ for a file at
// specs/requirements/diagrams.md), so that resolution has to happen here, client-side, once the
// current file's path is known. Skips anything already handled by another binder
// (data-workbench-file/data-object-id), in-page "#anchor" links (bindAnchorLinks' job), and
// absolute/external URLs (mailto:, http(s)://, a leading "/") — only a genuine relative path
// gets rewritten into an in-app file navigation.
function bindMarkdownRelativeLinks(root, currentPath) {
  root.querySelectorAll("a[href]").forEach((a) => {
    if (a.dataset.workbenchFile || a.dataset.objectId) return;
    const href = a.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(href)) return;
    const baseDir = currentPath.includes("/") ? currentPath.slice(0, currentPath.lastIndexOf("/")) : "";
    const resolved = normalizeNavPath(baseDir ? `${baseDir}/${href}` : href);
    a.dataset.workbenchFile = resolved;
    a.addEventListener("click", (e) => { e.preventDefault(); loadFile(resolved); });
  });
}

// In-page anchor links (TOC → section, "↑ Contents" → top) in rendered markdown.
// The doc is injected into a scrollable container, so native #hash navigation does
// not scroll it — intercept the click and scrollIntoView the target within the doc.
// Same GitHub-style slug rule bindAnchorLinks already uses to resolve
// existing "#foo" links against heading text — reused here so TOC-generated
// links land on the exact same target bindAnchorLinks would find for a
// hand-written anchor link.
function _headingSlug(text) {
  return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const DOC_TOC_MIN_HEADINGS = 3;

// Dynamic, optional table of contents: generated client-side from whatever
// H1-H3 headings the current file's rendered HTML actually has — no backend
// involvement, so it works for any markdown file without per-file setup.
// Hidden entirely below DOC_TOC_MIN_HEADINGS headings (not worth a TOC for
// a short page), and closed by default even when shown — "optional," not
// forced on every file view.
function renderDocToc(doc) {
  const toggle = document.getElementById("docTocToggle");
  const panel = document.getElementById("docToc");
  const list = document.getElementById("docTocList");
  if (!toggle || !panel || !list) return;

  // h1-h4: entity/use-case/page artifact documents (see markdown.js's entityArtifactMarkdown
  // etc.) render as an H2 title + H4 sections (no H3 at all — markdownToHtml maps "#" -> h2,
  // "###" -> h4, one level higher than the raw markdown's own hash count), so an h1-h3-only
  // selector caught just the single H2 title and never showed a TOC for any entity/use-case
  // page (always under DOC_TOC_MIN_HEADINGS). h4 is included for that reason, not h5+ — deeper
  // nesting isn't something any current document structure produces.
  const headings = [...doc.querySelectorAll("h1, h2, h3, h4")].filter((h) => h.textContent.trim());
  if (headings.length < DOC_TOC_MIN_HEADINGS) {
    toggle.hidden = true;
    panel.hidden = true;
    list.innerHTML = "";
    return;
  }

  const usedIds = new Set();
  const LEVEL_BY_TAG = { H1: 1, H2: 2, H3: 3, H4: 4 };
  list.innerHTML = headings.map((h) => {
    const text = h.textContent.trim();
    let id = h.id || _headingSlug(text) || "section";
    let unique = id;
    let n = 2;
    while (usedIds.has(unique)) { unique = `${id}-${n}`; n += 1; }
    usedIds.add(unique);
    if (!h.id) h.id = unique;
    const level = LEVEL_BY_TAG[h.tagName] || 3;
    return `<li class="doc-toc-item doc-toc-level-${level}"><a href="#${escapeHtml(unique)}" data-doc-toc-target="${escapeHtml(unique)}">${escapeHtml(text)}</a></li>`;
  }).join("");

  toggle.hidden = false;
  panel.hidden = true; // closed by default on every fresh file load

  list.querySelectorAll("[data-doc-toc-target]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const target = document.getElementById(a.dataset.docTocTarget);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function bindAnchorLinks(root) {
  root.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      if (!id) return;
      // match an explicit id, or a heading whose GitHub-style slug matches.
      let target = root.querySelector(`#${CSS.escape(id)}, [id="${id}"], [name="${id}"]`);
      if (!target) {
        target = [...root.querySelectorAll("h1,h2,h3,h4")].find(
          (h) => h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === id
        );
      }
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

// Quick-access "View" card: running app, built prototypes, docs — each shown
// only when available. App/docs URLs are detected server-side (/api/dashboard
// .views); prototypes come from /api/prototypes.

function prettyCategory(slug) {
  // governance → Governance
  // optional-rules → Optional Rules
  // reverse-engineering → Reverse Engineering
  return String(slug || "")
    .split(/[-_]/)
    .map((w) => w ? w[0].toUpperCase() + w.slice(1) : w)
    .join(" ");
}

async function loadRuleCategory(category) {
  exitDocEdit({ discard: true });
  setCurrentPath(null);
  document.getElementById("docTitle").textContent = `Rules · ${prettyCategory(category)}`;
  renderBreadcrumb(`.mde/method/rules/${category}/`);

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading ${escapeHtml(prettyCategory(category))} rules…</p>`;

  let byCat;
  try {
    byCat = await getJson("/api/method/rules");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load rules: ${escapeHtml(String(err))}</p>`;
    return;
  }

  const rules = byCat[category] || [];
  if (!rules.length) {
    doc.innerHTML = `
      <h2 class="category-heading">${escapeHtml(prettyCategory(category))} rules <span class="muted">(0)</span></h2>
      <div class="empty-state">No rules in this category.</div>
    `;
    return;
  }

  const rows = rules.map((r) => `
    <li class="rule-row">
      <a href="#" class="rule-link" data-workbench-file="${escapeHtml(r.path)}">
        <span class="rule-id">${escapeHtml(r.id)}</span>
        <span class="rule-title">${escapeHtml(r.title)}</span>
      </a>
      <span class="rule-status ${escapeHtml((r.status || "").toLowerCase())}">${escapeHtml(r.status || "")}</span>
    </li>
  `).join("");

  doc.innerHTML = `
    <h2 class="category-heading">${escapeHtml(prettyCategory(category))} rules <span class="muted">(${rules.length})</span></h2>
    <p class="category-note muted">Click any rule to read its source file (rendered markdown).</p>
    <ul class="rule-list">${rows}</ul>
  `;

  doc.querySelectorAll("[data-workbench-file]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      loadFile(a.dataset.workbenchFile);
    });
  });
}

// Doc toolbar wiring (Edit/Save/Cancel, TOC toggle/close); called once from app.js's init().
function initDocToolbar() {
  document.getElementById("docEditToggle")?.addEventListener("click", enterDocEdit);
  document.getElementById("docEditSave")?.addEventListener("click", saveDocEdit);
  document.getElementById("docEditCancel")?.addEventListener("click", () => exitDocEdit({ discard: true }));

  document.getElementById("docTocToggle")?.addEventListener("click", (e) => {
    const panel = document.getElementById("docToc");
    if (panel) panel.hidden = !panel.hidden;
    e.currentTarget.classList.toggle("is-active", panel && !panel.hidden);
  });
  document.getElementById("docTocClose")?.addEventListener("click", () => {
    const panel = document.getElementById("docToc");
    if (panel) panel.hidden = true;
    document.getElementById("docTocToggle")?.classList.remove("is-active");
  });
}

export { loadFile, setDocTabState, clearTracePanel, renderBreadcrumb, exitDocEdit, bindWorkbenchFileLinks, loadRuleCategory, initDocToolbar };
