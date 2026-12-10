// Document panel — extracted from app.js: loadFile() rendering into #doc, the breadcrumb, the
// in-place markdown editor, file history, in-doc link binding and the table of contents. It tells
// the core which document is on the screen (CurrentDocument.show), so components' document tools
// follow it through WorkbenchEvent.DocumentChanged.

import { getJson, putJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";
import { initEvidenceRaw, syncEvidenceRawToggle } from "../services/evidence-raw.js";
import { Address } from "../services/address.js";
import { DocumentFind } from "../services/document-find.js";
import { DocumentInfo } from "../core/DocumentInfo.js";
import { MarkdownEditor } from "./markdown-editor.js";
initEvidenceRaw(); // the tree hides raw evidence unless the viewer chose to see it

// The shell's view registry (services/view-registry.js): loadFile hands it any address another view
// is registered for. Until init, none.
let views = { find: () => null, show: async () => {} };
let setSystemTabRecord = () => {};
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
/** @type {import("../core/CurrentDocument.js").CurrentDocument | null} */
let currentDocument = null;

export function init(deps) {
  ({ views, setSystemTabRecord, syncBrowserHistory, hideAppHost, setAssistContext, bindKnownObjectLinks, renderMermaid, renderPanelInventory, impactDetailForPath, renderImpactDiffPreview, loadFileDetails, applyNavSelection, normalizeNavPath, currentDocument } = deps);
  if (deps.showCommitDiff) showCommitDiff = deps.showCommitDiff;
  if (deps.canShowCommitDiff) canShowCommitDiff = deps.canShowCommitDiff;
  // The core's own document tools follow the open document like any component's: on a view, Home
  // or a page that could not be opened (no document), Edit and Contents go.
  currentDocument?.follow((info) => CoreDocumentTools.follow(info));
}

// The core's tools in the document tools block: Edit on an editable file (not while editing it),
// Contents while the page has headings enough (renderDocToc). Without a document, neither.
class CoreDocumentTools {
  static follow(info) {
    const edit = document.getElementById("docEditToggle");
    if (edit) edit.hidden = !info?.editable || _docEditState.editing;
    if (info) return;
    const toc = document.getElementById("docTocToggle");
    if (toc) { toc.hidden = true; toc.classList.remove("is-active"); }
    const panel = document.getElementById("docToc");
    if (panel) panel.hidden = true;
  }
}

// What a commit changed in the open file (the review family's, late-bound; absent, history rows are a list).
let showCommitDiff = () => {};
let canShowCommitDiff = () => false;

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

// A page that takes a moment to come: once DELAY_MS has passed without it, the previous page is
// cleared and "Loading…" shown, so the click is visibly taken and the old page is not mistaken for
// the new one. A page that arrives sooner replaces the old one directly, without a flash.
class DocumentLoading {
  static DELAY_MS = 150;

  static after(view, path) { return new DocumentLoading(view, path); }

  constructor(view, path) {
    this.timer = setTimeout(() => this.show(view, path), DocumentLoading.DELAY_MS);
  }

  show(view, path) {
    if (!view.isCurrent()) return;
    const doc = document.getElementById("doc");
    if (!doc) return;
    const name = String(path).split("/").pop() || path;
    doc.innerHTML = `<p class="empty-state doc-loading" role="status">Loading ${escapeHtml(name)}…</p>`;
    const title = document.getElementById("docTitle");
    if (title) title.textContent = name;
    renderedDocument = null; // the page on screen is no longer the one rendered
  }

  stop() { clearTimeout(this.timer); }
}

async function loadFile(path, options = {}) {
  // An address another view is registered for ("roles:", "notes:", "__types__", …) opens that
  // view, here rather than in every caller, so the tree, a search result, a link or any other
  // loadFile() call lands on the same view. Everything else is a document the server renders.
  const address = Address.parse(path);
  const registered = address && views.find(address);
  if (registered) { await views.show(registered, address, options); return; }

  setSystemTabRecord(null, null); // leaving entity data (if we were there) — System tab is record-scoped
  exitDocEdit({ discard: true }); // before the await below, not just via hideAppHost() after it
  const historyMode = options.historyMode || "push";
  const view = setCurrentPath(path);
  view.canReload = () => !_docEditState.editing;
  syncBrowserHistory(getCurrentPath(), historyMode);
  // The file's details are fetched beside the file itself, not after it has rendered: the right
  // panel follows the page at once instead of showing the previous file's details meanwhile.
  loadFileDetails(path, { force: true });
  const loading = renderedDocument?.path === path ? null : DocumentLoading.after(view, path);
  let data;
  try {
    data = await getJson(`/api/file?path=${encodeURIComponent(path)}`, { signal: view.signal });
  } catch (err) {
    loading?.stop();
    if (!view.isCurrent()) return; // superseded by a later loadFile() while this was in flight
    // A stale/broken path (e.g. an old annotation's pagePath pointing at a file/folder that no
    // longer exists — the server's own path-safety guard 400s a "../" escape, a moved/renamed
    // file 404s) used to leave this uncaught: currentPath/the URL had already been updated above,
    // then the rejection propagated silently out of whatever called loadFile() (a click handler
    // with no catch of its own), so the click looked like it did nothing at all — no error, no
    // content change, the document panel just stayed on whatever it showed before. Show the
    // failure in the doc panel itself instead, the same way this function already does below for
    // other failure paths, so a bad annotation/link is visibly broken rather than silently inert.
    // Also reset the same right-panel/header state the success path below owns (the open
    // document, so components' tools hide; the trace panel) — previously left showing the PREVIOUS file's state, since
    // this early return skipped every line that normally clears them.
    hideAppHost();
    const docTitleEl = document.getElementById("docTitle");
    if (docTitleEl) docTitleEl.textContent = "Could not open file";
    const doc = document.getElementById("doc");
    if (doc) doc.innerHTML = `<p class="empty-state">Could not open “${escapeHtml(path)}”: ${escapeHtml(String(err.message || err))}</p>`;
    currentDocument?.clear(); // no document: the components' document tools hide (DocumentChanged)
    renderBreadcrumb("");
    _docTabState.path = path;
    _docTabState.hasTrace = false;
    clearTracePanel();
    loadFileDetails(null, { force: true });
    applyNavSelection();
    announceShown(path);
    return;
  }
  loading?.stop();
  if (!view.isCurrent()) return; // superseded by a later loadFile() while this was in flight
  const doc = document.getElementById("doc");
  const signature = JSON.stringify([data, impactDetailForPath(path)]);
  // Rebuild notifications also arrive for unrelated files. Keep live diagrams, embedded
  // panels, selection and scroll intact when the server rendered the same document.
  if (renderedDocument?.path === path && renderedDocument.signature === signature
      && renderedDocument.node === doc.firstChild) {
    _docEditState.version = data.version;
    loadFileHistory(path);
    loadFileDetails(path); // already fetched, beside the file
    applyNavSelection();
    // The same document stays on the page: a search's marks are replaced, or cleared.
    if (options.find) DocumentFind.apply(doc, options.find);
    else if (historyMode !== "replace") DocumentFind.clear(doc);
    currentDocument?.show(DocumentInfo.fromServer(path, data, { prose: DocumentInfo.hasProse(doc) })); // unchanged: announces nothing
    announceShown(path);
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
  syncEvidenceRawToggle(doc);
  bindKnownObjectLinks(doc);
  bindWorkbenchFileLinks(doc);
  bindMarkdownRelativeLinks(doc, path);
  bindAnchorLinks(doc);
  renderDocToc(doc);
  renderMermaid(doc);
  renderPanelInventory(doc, path);
  const impactDiff = renderImpactDiffPreview(impactDetailForPath(path), { panel: true });
  if (impactDiff) doc.prepend(impactDiff);
  renderedDocument = { path, signature, node: doc.firstChild };

  _docEditState = { path, raw: data.raw || "", version: data.version, editable: data.mode === "markdown", editing: false };

  // The document is on the screen: the tools that depend on it follow (Edit here; Live on an
  // entity, the entity-data family's; Suggest on prose, annotations').
  currentDocument?.show(DocumentInfo.fromServer(path, data, { prose: DocumentInfo.hasProse(doc) }));

  // Per-file traceability appears in the right panel for any markdown file —
  // computed live from that file's own [text](href) links, both directions.
  _docTabState.path = path;
  clearTracePanel();
  const hasTrace = path.toLowerCase().endsWith(".md") || path.toLowerCase().endsWith(".markdown");
  _docTabState.hasTrace = hasTrace;
  loadFileHistory(path);
  loadFileDetails(path); // already fetched, beside the file
  applyNavSelection();
  // Opened from a search result (components/search.js): the text it matched, marked and scrolled to.
  if (options.find) DocumentFind.apply(doc, options.find);
  announceShown(path);
}

// "workbench:navigate" (services/router.js) is announced when a page is asked for, before it has
// come; this one once it is on the screen, its title set: what reads the page (the review's header
// bar, its title) waits for it.
function announceShown(path) {
  try { window.dispatchEvent(new CustomEvent("workbench:page-shown", { detail: { path } })); }
  catch (error) { console.error("Page-shown listener failed", error); }
}

// Swap the rendered #doc article for the editor: CodeMirror (#docEditorCm, views/markdown-editor.js) when its
// vendored file is there, else the raw-text #docEditor textarea. Only ever entered for the file currently loaded
// (loadFile resets/exits this on every navigation), so there's no cross-file leakage to guard against here.
// Ctrl+S (Cmd+S) saves in either.
let _markdownEditor = null;
async function enterDocEdit() {
  if (!_docEditState.editable || _docEditState.editing) return;
  const editing = _docEditState;
  editing.editing = true;
  document.getElementById("doc").hidden = true;
  document.getElementById("docEditToggle").hidden = true;
  document.getElementById("docEditSave").hidden = false;
  document.getElementById("docEditCancel").hidden = false;
  const cm = await MarkdownEditor.open(document.getElementById("docEditorCm"), { doc: editing.raw, onSave: () => saveDocEdit({ stay: true }) });
  // left, or another file opened, while CodeMirror was loading: nothing to show it in
  if (_docEditState !== editing || !editing.editing) { cm?.close(); return; }
  if (cm) { _markdownEditor = cm; cm.focus(); return; }
  const editor = document.getElementById("docEditor");
  editor.value = editing.raw;
  editor.hidden = false;
  editor.focus();
}

// discard: true drops any unsaved textarea edits (navigating away, or an
// explicit Cancel). Also the safe no-op path when not currently editing —
// loadFile calls this unconditionally on every navigation.
// reload: Cancel after a Ctrl+S, the page drawn again as saved (not when leaving for another page: that one loads).
function exitDocEdit({ discard, reload = false } = {}) {
  if (!_docEditState.editing) return;
  if (!discard) return; // Save calls this only after a successful write
  _docEditState.editing = false;
  _markdownEditor?.close();
  _markdownEditor = null;
  document.getElementById("docEditor").hidden = true;
  // saved with Ctrl+S while editing, then Cancel: the page as saved, read again
  if (_docEditState.stale) { _docEditState.stale = false; if (reload && getCurrentPath() === _docEditState.path) loadFile(_docEditState.path, { historyMode: "replace" }); }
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
// stay: Ctrl+S, which saves and goes on editing; the Save button saves and shows the page.
async function saveDocEdit({ stay = false } = {}) {
  const path = _docEditState.path;
  const content = _markdownEditor ? _markdownEditor.text : document.getElementById("docEditor").value;
  const saveBtn = document.getElementById("docEditSave");
  saveBtn.disabled = true;
  try {
    const editing = _docEditState;
    const data = await putJson(`/api/file?path=${encodeURIComponent(path)}`, { content, version: editing.version });
    // The write already succeeded even if the user navigated away mid-save —
    // only the redundant re-render of a no-longer-shown doc is skipped.
    // Editing state for THIS path is still cleared either way, so a stale
    // textarea can't linger open over whatever the user navigated to.
    if (_docEditState === editing && getCurrentPath() === path && stay) {
      // Ctrl+S: the page is drawn again when the editor is left (a hidden page draws its diagrams wrongly)
      _docEditState.raw = content;
      _docEditState.version = data.version;
      _docEditState.stale = true;
    } else if (_docEditState === editing && getCurrentPath() === path) {
      _docEditState.stale = false;   // drawn here, as saved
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
    if (_docEditState === editing && !stay) exitDocEdit({ discard: true });
    // The saved file is a new version of the open document: announced, so what depends on it follows.
    const open = currentDocument?.document;
    if (open?.path === path && getCurrentPath() === path) {
      currentDocument.show(open.with({ version: data.version ?? null, prose: DocumentInfo.hasProse(document.getElementById("doc")) }));
    }
  } catch (err) {
    alert(`Save failed: ${err}`);
  } finally {
    saveBtn.disabled = false;
  }
}

// Git history for the selected file, in the right panel’s Details tab (Git history).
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
  // With the review family on, a row opens what that commit changed in this file, above the page.
  const clickable = canShowCommitDiff();
  const html = commits.map((c) => `
    <li class="history-row${clickable ? " history-row-clickable" : ""}"${clickable ? ` data-history-commit="${escapeHtml(c.hash || "")}" tabindex="0" role="button" title="Show what this commit changed in this file"` : ""}>
      <span class="history-meta">
        <code class="history-hash">${escapeHtml(c.hash || "")}</code>
        <span class="history-date">${escapeHtml(c.date || "")}</span>
        <span class="history-author">${escapeHtml(c.author || "")}</span>
      </span>
      <span class="history-subject">${escapeHtml(c.subject || "")}</span>
    </li>`).join("");
  if (list.innerHTML !== html) list.innerHTML = html;
  if (!clickable || list.dataset.commitDiffBound) return;
  list.dataset.commitDiffBound = "1";
  const open = (row) => {
    list.querySelectorAll(".history-row.selected").forEach((r) => r.classList.remove("selected"));
    row.classList.add("selected");
    showCommitDiff(historyPath, row.dataset.historyCommit);
  };
  list.addEventListener("click", (e) => { const row = e.target.closest("[data-history-commit]"); if (row) open(row); });
  list.addEventListener("keydown", (e) => {
    const row = e.target.closest("[data-history-commit]");
    if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(row); }
  });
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
    // "glossary.md#order": the file, then the heading in it.
    const hash = href.indexOf("#");
    const target = hash < 0 ? href : href.slice(0, hash);
    const anchor = hash < 0 ? "" : href.slice(hash + 1);
    const baseDir = currentPath.includes("/") ? currentPath.slice(0, currentPath.lastIndexOf("/")) : "";
    const resolved = resolveRelativePath(baseDir, target);
    if (!resolved) return;
    a.dataset.workbenchFile = resolved;
    a.addEventListener("click", async (e) => {
      e.preventDefault();
      await loadFile(resolved);
      if (anchor && getCurrentPath() === resolved) scrollToHeading(document.getElementById("doc"), anchor);
    });
  });
}

// A link's target against the folder of the document it is in: "." and ".." resolved, %-escapes
// decoded, so the path is the file's own (the tree selects it, the URL names it). A link that climbs
// above the project keeps its leading ".." (a Meta-model page opened from a spec header lives
// outside the project, at ../../mde/tools/method/...): the server's access rules decide whether it
// may be read. Giving up instead left the raw href, which the browser fetched as a Workbench URL: a 404.
function resolveRelativePath(baseDir, href) {
  let decoded = href;
  try { decoded = decodeURIComponent(href); } catch { /* keep it as written */ }
  const parts = [];
  for (const segment of `${baseDir}/${decoded}`.replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") { if (parts.length && parts[parts.length - 1] !== "..") parts.pop(); else parts.push(".."); continue; }
    parts.push(segment);
  }
  return normalizeNavPath(parts.join("/"));
}

// Scrolls to the element with that id, or the heading whose slug it is (the same rule as an
// in-page link). Returns whether it found one.
function scrollToHeading(root, id) {
  const target = findHeading(root, id);
  if (target) target.scrollIntoView({ block: "start" });
  return Boolean(target);
}

// The element with that id, or the heading whose slug it is; null when there is none.
function findHeading(root, id) {
  if (!root || !id) return null;
  let decoded = id;
  try { decoded = decodeURIComponent(id); } catch { /* keep it as written */ }
  return root.querySelector(`[id="${CSS.escape(decoded)}"], [name="${CSS.escape(decoded)}"]`)
    || [...root.querySelectorAll("h1,h2,h3,h4,h5,h6")].find((h) => _headingSlug(h.textContent) === decoded.toLowerCase())
    || null;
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
      // an explicit id, or a heading whose GitHub-style slug matches
      if (scrollToHeading(root, a.getAttribute("href").slice(1))) e.preventDefault();
    });
  });
}

// Doc toolbar wiring (Edit/Save/Cancel, TOC toggle/close); called once from app.js's init().
function initDocToolbar() {
  document.getElementById("docEditToggle")?.addEventListener("click", enterDocEdit);
  document.getElementById("docEditSave")?.addEventListener("click", saveDocEdit);
  document.getElementById("docEditCancel")?.addEventListener("click", () => exitDocEdit({ discard: true, reload: true }));
  // Ctrl+S (Cmd+S) saves in the plain text box too, as in CodeMirror
  document.getElementById("docEditor")?.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") { e.preventDefault(); saveDocEdit({ stay: true }); }
  });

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

export { loadFile, setDocTabState, clearTracePanel, renderBreadcrumb, exitDocEdit, bindWorkbenchFileLinks, initDocToolbar };
// For pages rendered outside #doc (components/link-preview.js, components/page-stack.js): the same
// link resolution and in-page anchors as the document itself.
export { bindMarkdownRelativeLinks, bindAnchorLinks, findHeading };
