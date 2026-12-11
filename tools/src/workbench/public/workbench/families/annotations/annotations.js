// The Annotations feature: element-anchored comments on a rendered page (distinct from Review's
// whole-page status/note, and from the entity/use-case-targeted notes.jsonl concept — see
// AGENTS.md rule #8 and review.js's own header comment for that distinction). Owns
// annotationState, the annotation-core.mjs bridge, the per-page marker rendering, the editor,
// screenshot capture, and the Annotations list view.
//
// It depends on the core only (specs/architecture/workbench.md): the shell's functions it
// is handed, the CurrentPage service for the page it annotates, PageMode for its work on the page,
// and the extensions. It calls no other component: an embedded app's page reaches it through the
// Embedded* events, and review hears its changes through AnnotationsChanged and PageShown. Its
// chrome goes into the page's slots (AnnotationsChrome.js); what others may ask of it is a command
// (AnnotationsCommand). It exports init and its view only.
import { escapeHtml } from "../../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../../services/router.js";
import { ViewRegistry } from "../../services/view-registry.js";
import { WorkbenchEvent } from "../../core/extensions/WorkbenchEvent.js";
import { CoreCommand } from "../../core/CoreCommand.js";
import { AnnotationsChrome } from "./AnnotationsChrome.js";

// What other parts of the Workbench may ask of annotations, by id (core/Commands.js). Not exported:
// a caller names the id ("annotations.open-view"), and never imports this module.
const AnnotationsCommand = Object.freeze({
  /** Opens the Annotations view: every note in the project. */
  OpenView: "annotations.open-view",
  /** Turns Annotate mode on or off. { on } (toggles when absent) */
  SetMode: "annotations.set-mode",
});
// The page modes it works in (core/PageMode.js).
const Mode = Object.freeze({ Annotate: "annotate", Suggest: "suggest" });

let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let setDocTabState = () => {};
let applyNavSelection = () => {};
let loadFile = async () => {};
let loadHome = async () => {};
let projectApiUrl = (p) => p;
let normalizeNavPath = (p) => p;
let updateTreeReviewIcons = () => {};
/** @type {import("../../core/extensions/EventBus.js").EventBus | null} */
let events = null;
/** @type {import("../../core/CurrentPage.js").CurrentPage | null} */
let currentPage = null;
/** @type {import("../../core/PageMode.js").PageMode | null} */
let pageMode = null;
/** @type {import("../../core/CurrentDocument.js").CurrentDocument | null} */
let currentDocument = null;
/** @type {import("../../core/Commands.js").Commands | null} */
let commands = null;

export function init(deps) {
  ({
    syncBrowserHistory, renderBreadcrumb, clearTracePanel,
    loadFileDetails, setDocTabState, applyNavSelection, loadFile, loadHome,
    projectApiUrl, normalizeNavPath, updateTreeReviewIcons, currentPage, pageMode, currentDocument,
  } = deps);
  events = deps.extensions.events;
  commands = deps.extensions.commands;
  AnnotationsChrome.contributeTo(deps.extensions);
  deps.extensions.commands.register("annotations", { id: AnnotationsCommand.OpenView, label: "Show all annotations", run: () => loadAnnotationsView() });
  deps.extensions.commands.register("annotations", { id: AnnotationsCommand.SetMode, label: "Annotate", run: ({ on } = {}) => setAnnotationMode(on ?? !annotationState.mode) });
  // What reaches this component from outside, all through the core's events.
  events.on(WorkbenchEvent.RefreshSettled, () => scheduleAnnotationsRender());
  events.on(WorkbenchEvent.DetailsShown, () => renderAnnotationsForPage());
  events.on(WorkbenchEvent.EmbeddedPageChanged, () => { annotationState.listRenderKey = ""; scheduleAnnotationsRender(); });
  events.on(WorkbenchEvent.EmbeddedPositions, ({ positions }) => handleAppPositions(Array.isArray(positions) ? positions : []));
  events.on(WorkbenchEvent.EmbeddedAnnotateRequested, ({ pagePath, target }) => {
    if (!annotationApi || !target) return;
    // The note belongs to the embedded page, not the view that shows it.
    annotationState.appPagePath = pagePath;
    openAnnotationEditor(target);
  });
  deps.extensions.startup.register("annotations", { id: "annotations", start: () => initAnnotations() });
}

const annotationState = {
  annotations: [],
  mode: false,
  editing: null,
  editingAnnotationId: null,
  editingPagePath: null,
  renderTimer: null,
  listRenderKey: "",
  observer: null,
  // When set, the editor is annotating an element inside the embedded app
  // iframe (a different origin). The pagePath is the app route, namespaced
  // "app:<route>", and the live target lives in the iframe — not this document.
  appPagePath: null,
  // Where the backend reports notes are saved, when it says; surfaced in the
  // panel header so the user sees where notes are stored.
  savedTo: "",
  // A captured screenshot staged in the editor but not yet saved — a data:image/...;base64,...
  // URL right after capture (see captureAnnotationScreenshot), or an already-saved annotation's
  // app-relative path (work/notes/<id>.png) once loaded back for editing; screenshotSrc() below
  // renders either correctly. Cleared on close/save so a stale capture from a previous
  // annotation never leaks into a new one, same lifecycle as `editing`/`editingAnnotationId`.
  screenshot: null,
  // Review Mode: a whole-page status + note (no element target), distinct
  // from the element-anchored annotations above. Stored in the same
  // annotations.json as an entry with target: null and a "status" field.
  reviewMode: false,
};
let annotationCore = null;
let annotationApi = null;

function buildAnnotationApi() {
  return annotationCore.createAnnotationApi(projectApiUrl("/api/annotations"));
}

function annotationPagePath() {
  // While capturing a new embedded-page annotation the editor pins that page.
  if (annotationState.appPagePath) return annotationState.appPagePath;
  // Else the current page, as the core names it: the embedded page while its view shows it.
  return currentPage.pagePath();
}

let _annotationStatusClearTimer = null;

function setAnnotationStatus(message, isError = false) {
  const note = document.getElementById("annotationActiveNote");
  if (!note) return;
  if (_annotationStatusClearTimer) {
    clearTimeout(_annotationStatusClearTimer);
    _annotationStatusClearTimer = null;
  }
  note.textContent = message || "";
  note.classList.toggle("annotation-error", Boolean(isError));
  // Transient confirmations (e.g. "Annotation saved.") shouldn't linger in
  // the panel forever — only in-progress/error states are meant to stick
  // around until the next action supersedes them.
  if (message && !isError) {
    _annotationStatusClearTimer = setTimeout(() => {
      note.textContent = "";
      _annotationStatusClearTimer = null;
    }, 2500);
  }
}

function describeAnnotationTarget(element, root = null) {
  return annotationCore.describeTarget(element, root);
}

function resolveAnnotationTarget(target, doc = document) {
  return annotationCore.resolveTarget(target, doc);
}

async function fetchAnnotations() {
  try {
    const doc = await annotationApi.fetchDocument();
    annotationState.annotations = Array.isArray(doc.annotations) ? doc.annotations : [];
    annotationState.savedTo = typeof doc.savedTo === "string" ? doc.savedTo : "";
  } catch (err) {
    console.warn("[workbench] annotations unavailable", err);
    annotationState.annotations = [];
  }
  renderAnnotationsForPage();
  events.emit(WorkbenchEvent.AnnotationsChanged, {});
  updateTreeReviewIcons();
}

async function postAnnotation(annotation) {
  await annotationApi.create(annotation);
}

// Only this annotation's changed fields are sent: an annotation someone else added or removed
// meanwhile is left as it is.
async function updateAnnotation(annotationId, patch) {
  await annotationApi.update(annotationId, patch);
}

async function deleteAnnotation(annotationId) {
  try {
    await annotationApi.remove(annotationId);
  } catch (err) {
    if (!String(err).includes("404")) throw err;
  }
}

function annotationsForCurrentPage() {
  const pagePath = annotationPagePath();
  return annotationState.annotations.filter((annotation) => {
    if (!annotation) return false;
    if (annotation.pagePath === pagePath) return true;
    // Pre-tab Dashboard annotations are treated as Overview annotations.
    return pagePath === "dashboard:overview" && annotation.pagePath === "dashboard";
  });
}

function sortedAnnotations() {
  // Group by page, then chronological within a page (oldest first) so a new
  // annotation appears at the bottom of its page's list, not the top.
  return [...annotationState.annotations].filter(Boolean).sort((a, b) => {
    const pageCompare = String(a.pagePath || "").localeCompare(String(b.pagePath || ""));
    if (pageCompare) return pageCompare;
    return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
  });
}

function scheduleAnnotationsRender() {
  if (annotationState.renderTimer) clearTimeout(annotationState.renderTimer);
  annotationState.renderTimer = setTimeout(() => {
    annotationState.renderTimer = null;
    renderAnnotationsForPage();
  }, 80);
}

async function toggleAnnotationDone(annotationId) {
  const annotation = annotationState.annotations.find((a) => a && a.id === annotationId);
  if (!annotation) return;
  try {
    await updateAnnotation(annotationId, { done: !annotation.done });
    await fetchAnnotations();
  } catch (err) {
    console.error("[workbench] mark-done failed", err);
    setAnnotationStatus(`Could not update: ${String(err)}`, true);
  }
}

function syncAnnotationEditorActions() {
  const annotation = annotationState.editingAnnotationId
    ? annotationState.annotations.find((item) => item && item.id === annotationState.editingAnnotationId)
    : null;
  const deleteButton = document.getElementById("annotationDelete");
  const doneButton = document.getElementById("annotationDone");
  const existing = Boolean(annotation);
  if (deleteButton) deleteButton.disabled = !existing;
  if (doneButton) {
    doneButton.disabled = !existing;
    doneButton.textContent = annotation?.done ? "Reopen" : "Close";
    doneButton.title = existing
      ? (annotation?.done ? "Reopen this annotation" : "Close this annotation")
      : "Save the annotation before closing it";
    doneButton.classList.toggle("is-done", Boolean(annotation?.done));
  }
}

function renderAnnotationsForPage() {
  // The editor belongs to the item it was opened on: moving to another node discards it
  // (closeAnnotationEditor re-renders, and with editingPagePath cleared this can't loop).
  if (annotationState.editingPagePath && annotationState.editingPagePath !== annotationPagePath()) {
    closeAnnotationEditor();
    return;
  }
  document.querySelectorAll(".annotation-marker").forEach((marker) => marker.remove());
  // A new page: the review form shows that page's status/note. Only then: reloading it on every
  // render would overwrite what the reviewer is typing. (The status line is not cleared here either:
  // a render follows any change on the page, and a message must outlive it.)
  const pagePath = annotationPagePath();
  if (pagePath !== annotationState.renderedPagePath) {
    annotationState.renderedPagePath = pagePath;
    events.emit(WorkbenchEvent.PageShown, { pagePath });
  }
  const onPage = annotationsForCurrentPage();
  const allAnnotations = sortedAnnotations();
  updateAnnotationCountBadge(allAnnotations.length);
  const savedTo = document.getElementById("annotationSavedTo");
  if (savedTo) {
    if (annotationState.savedTo) {
      savedTo.textContent = `Saved to: ${annotationState.savedTo}`;
      savedTo.title = annotationState.savedTo;
      savedTo.hidden = false;
    } else {
      savedTo.hidden = true;
    }
  }
  renderDetailsPageAnnotations(onPage);
  if (!String(pagePath).startsWith("app:") && !annotationState.suggesting) renderDocMarkups(onPage);

  const section = document.getElementById("details-page-annotations-section");
  if (section) {
    const editorOpen = !document.getElementById("annotationEditor")?.hidden;
    section.hidden = !(onPage.length || annotationState.mode || editorOpen);
  }

  const current = annotationPagePath();
  if (String(current).startsWith("app:")) {
    // App page: targets live in the iframe. Ask the bridge to measure them and
    // draw markers when its positions come back (see handleAppPositions).
    requestAppMarkerPositions(onPage);
    return;
  }
  onPage.forEach((annotation, index) => {
    const target = resolveAnnotationTarget(annotation.target);
    if (!target || target.closest("[data-annotations-ui]")) return;
    const rect = target.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    placeAnnotationMarker(annotation, index + 1, Math.max(8, rect.right - 8), Math.max(8, rect.top - 8));
  });
}

// Header Annotation Bar's count badge -- clicking it loads ALL annotations
// (every page, project-wide) into the main #doc panel (see loadAnnotationsView).
function updateAnnotationCountBadge(total) {
  const btn = document.getElementById("annotationCountBtn");
  if (!btn) return;
  const text = `${total} note${total === 1 ? "" : "s"}`;
  if (btn.textContent !== text) btn.textContent = text;
}

// "Annotations on this page" in the Details tab: this page's annotations,
// with the SAME inline edit/delete affordance the old Annotations tab's
// list had (data-annotation-edit opens the shared #annotationEditor, now
// living in this same section instead of a separate tab).
function renderDetailsPageAnnotations(onPage) {
  const list = document.getElementById("detailsPageAnnotationList");
  if (!list) return;
  const html = onPage.length
    ? onPage.map((annotation) => {
        const id = escapeHtml(annotation.id || "");
        const isDone = Boolean(annotation.done);
        const thumb = annotation.screenshot ? `<img class="annotation-note-thumb" src="${escapeHtml(screenshotSrc(annotation.screenshot))}" alt="">` : "";
        return `
        <li class="${isDone ? "annotation-done" : ""}">
          <button type="button" class="annotation-focus" data-annotation-focus="${id}" title="Go to this annotation on the page">
            ${thumb}
            <span class="annotation-note">${escapeHtml(annotation.note || "")}</span>
          </button>
          <span class="annotation-ops">
            ${isDone ? "" : `<button type="button" class="annotation-op annotation-op-send" data-annotation-send="${id}" title="Send to the agent: copies a prompt to paste into your AI agent, in this project's folder" aria-label="Send to the agent">➤</button>`}
            <button type="button" class="annotation-op annotation-op-edit" data-annotation-edit="${id}" title="Edit" aria-label="Edit annotation">✎</button>
          </span>
          ${annotation.answer ? `<span class="annotation-answer"><b>Agent:</b> ${escapeHtml(annotation.answer)}${annotation.destination ? ` <small>(${escapeHtml(annotation.destination)})</small>` : ""}</span>` : ""}
        </li>`;
      }).join("") + (onPage.filter((a) => !a.done).length > 1
        ? `<li class="annotation-send-all"><button type="button" class="annotation-op" data-annotation-send="*">➤ Send the ${onPage.filter((a) => !a.done).length} open ones to the agent</button></li>` : "")
    : `<li class="annotation-empty">No annotations on this page.</li>`;
  if (list.dataset.rendered !== html) { list.innerHTML = html; list.dataset.rendered = html; }
}

// "Send to the agent" (the hand-off by copy and paste: the agent works in this project's folder, where the annotations
// are, work/notes/page-annotations.jsonl): a prompt naming the annotation (or every open one on this page) is copied, to
// paste into the agent. The agent makes the change, then marks each done with where it went (destination) and its
// answer (answer), which shows under the annotation here (the Method's Annotation).
async function sendToAgent(which) {
  const open = annotationState.annotations.filter((a) => a && !a.done && (a.pagePath || "") === (annotationPagePath() || ""));
  const chosen = which === "*" ? open : annotationState.annotations.filter((a) => a && a.id === which);
  if (!chosen.length) return;
  const one = (a) => {
    const t = a.target || {};
    const where = [t.tag ? `<${t.tag}>` : "", t.text ? `"${String(t.text).slice(0, 80)}"` : "", t.markup ? `the text "${String(t.markup.quote).slice(0, 80)}"` : ""].filter(Boolean).join(" ");
    return `- ${a.id}: "${a.note}"${a.pagePath ? ` on ${a.pagePath}` : ""}${where ? `, at ${where}` : ""}${a.screenshot ? ` (screenshot: ${a.screenshot})` : ""}`;
  };
  const prompt = [
    `Act on ${chosen.length === 1 ? "this annotation" : `these ${chosen.length} annotations`}, in work/notes/page-annotations.jsonl:`,
    ...chosen.map(one),
    "",
    "Make each change where it belongs (the Specs first), or say why not. Then mark each done in that file: \"done\": true, where the change went in \"destination\", and your answer for me in \"answer\".",
  ].join("\n");
  try {
    await navigator.clipboard.writeText(prompt);
    setAnnotationStatus(`Copied: paste it into your AI agent, working in this project's folder. Its answer will show here.`);
  } catch {
    window.prompt("Copy this, and paste it into your AI agent:", prompt);
  }
}

// Shared marker builder (used by both doc markers and app/iframe markers).
function placeAnnotationMarker(annotation, label, left, top) {
  const marker = document.createElement("button");
  marker.type = "button";
  marker.className = "annotation-marker";
  marker.dataset.annotationId = annotation.id || "";
  marker.dataset.annotationsUi = "true";
  marker.textContent = String(label);
  marker.title = annotation.note || "Annotation";
  marker.style.left = `${left}px`;
  marker.style.top = `${top}px`;
  marker.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    openAnnotationContext(annotation.id);
  });
  document.body.appendChild(marker);
}

// App markers: index the current-page annotations and ask the iframe bridge to
// measure them. handleAppPositions draws them when the reply arrives.
let appMarkerAnnotations = [];
function requestAppMarkerPositions(onPage) {
  appMarkerAnnotations = onPage;
  const frame = document.getElementById("appFrame");
  if (!frame || !frame.contentWindow || !onPage.length) return;
  const items = onPage.map((a) => ({ id: a.id, target: a.target }));
  frame.contentWindow.postMessage({ type: "mde-annotate-locate", items }, "*");
}

function handleAppPositions(positions) {
  // Only meaningful while the app view is showing.
  const frame = document.getElementById("appFrame");
  if (!frame || !String(annotationPagePath()).startsWith("app:")) return;
  document.querySelectorAll(".annotation-marker").forEach((m) => m.remove());
  const frameRect = frame.getBoundingClientRect();
  const byId = new Map(appMarkerAnnotations.map((a) => [a.id, a]));
  positions.forEach((pos, i) => {
    if (!pos || !pos.visible) return;
    const annotation = byId.get(pos.id);
    if (!annotation) return;
    // Offset iframe-local coords by the iframe's position in the WB viewport.
    const left = frameRect.left + pos.x - 8;
    const top = frameRect.top + pos.y - 8;
    // Skip markers that fall outside the iframe's visible area. Don't clamp to
    // the edge — a clamped marker can land over the right annotation panel and,
    // because markers sit above it, swallow clicks on the delete/edit buttons.
    if (left < frameRect.left || left > frameRect.right - 16 ||
        top < frameRect.top || top > frameRect.bottom - 16) {
      return;
    }
    placeAnnotationMarker(annotation, i + 1, left, top);
  });
}

async function navigateToAnnotationPage(annotation) {
  const pagePath = normalizeNavPath(annotation?.pagePath || "");
  if (!pagePath) return;
  // App annotations ("app:<route>"): open the live app view, then point the
  // iframe at the annotated route so the element is in view.
  // An embedded page ("app:<route>"): the view that embeds it shows it (the running app).
  if (pagePath.startsWith("app:")) {
    events.emit(WorkbenchEvent.OpenEmbeddedPage, { pagePath });
    return;
  }
  if (pagePath === annotationPagePath()) return;
  if (pagePath === "dashboard" || pagePath.startsWith("dashboard:")) {
    // Annotations pinned before the dashboard was removed land on the home view.
    await loadHome();
  } else if (pagePath.startsWith("prototype/")) {
    // Whatever view shows a prototype page (the running app's), through the core's view registry.
    await ViewRegistry.shared.open(pagePath);
  } else {
    await loadFile(pagePath);
  }
}

async function focusAnnotation(annotationId) {
  const annotation = annotationState.annotations.find((item) => item && item.id === annotationId);
  if (!annotation) return;
  await navigateToAnnotationPage(annotation);
  if (String(annotation.pagePath || "").startsWith("app:")) {
    // Target lives in the cross-origin iframe — ask the bridge to highlight it.
    const frame = document.getElementById("appFrame");
    if (frame && frame.contentWindow) {
      const send = () => frame.contentWindow.postMessage(
        { type: "mde-annotate-focus", target: annotation.target }, "*");
      // The iframe may still be navigating to the route; retry briefly.
      send();
      setTimeout(send, 400);
      setTimeout(send, 900);
    }
  } else {
    const target = resolveAnnotationTarget(annotation.target);
    if (target) {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      target.classList.add("annotation-target-flash");
      setTimeout(() => target.classList.remove("annotation-target-flash"), 1400);
    }
  }
  const note = document.getElementById("annotationActiveNote");
  if (note) note.textContent = annotation.note || "";
}

async function openAnnotationContext(annotationId) {
  const annotation = annotationState.annotations.find((item) => item && item.id === annotationId);
  if (!annotation) return;
  await focusAnnotation(annotationId);
  openAnnotationEditor(annotation.target, annotation);
}

function openAnnotationEditor(target, annotation = null) {
  annotationState.editing = target;
  annotationState.editingAnnotationId = annotation?.id || null;
  // Remembered so renderAnnotationsForPage() can close the editor if the user navigates away.
  annotationState.editingPagePath = annotationPagePath();
  const editor = document.getElementById("annotationEditor");
  const note = document.getElementById("annotationNote");
  const meta = document.getElementById("annotationTargetMeta");
  const section = document.getElementById("details-page-annotations-section");
  // The section is in the core's Details slot; file-details.js places the slot (its newest render
  // always puts it back), so it is not moved from here. The editor must be seen: the right panel is opened if collapsed.
  void commands?.run(CoreCommand.ShowDetails);
  if (section) section.hidden = false;
  if (editor) editor.hidden = false;
  if (note) {
    note.value = annotation?.note || "";
    note.focus();
    note.select();
  }
  if (meta) {
    const path = annotation?.pagePath || annotationPagePath() || "";
    meta.innerHTML = `<span class="annotation-meta-path">${escapeHtml(path || "dashboard")}</span>`
      + (target?.markup
        ? `<span class="annotation-meta-target">Selected: “${escapeHtml(target.markup.quote.slice(0, 120))}”</span>`
        : `<span class="annotation-meta-target">${escapeHtml(target?.tag ? `<${target.tag}>` : "")}${target?.text ? ` “${escapeHtml(target.text.slice(0, 60))}”` : ""}</span>`);
  }
  // Text markup: the change proposed for the selected text (the file itself is never changed).
  const markupBox = document.getElementById("annotationMarkup");
  if (markupBox) {
    markupBox.hidden = !target?.markup;
    if (target?.markup) {
      const kind = target.markup.kind || "replace";
      document.querySelectorAll('input[name="annotationMarkupKind"]').forEach((r) => { r.checked = r.value === kind; });
      const text = document.getElementById("annotationMarkupText");
      if (text) text.value = target.markup.text || (kind === "replace" ? target.markup.quote : "");
      syncMarkupFields();
      if (!annotation && note) { note.placeholder = "Why (optional)"; text?.focus(); text?.select(); }
    } else if (note) note.placeholder = "Reviewer note...";
  }
  annotationState.screenshot = annotation?.screenshot || null;
  renderAnnotationScreenshotPreview();
  syncAnnotationEditorActions();
  setAnnotationStatus("");
}

// The markup's kind decides whether it takes new text: Replace and Insert do; Delete and Comment don't.
function markupKind() {
  return document.querySelector('input[name="annotationMarkupKind"]:checked')?.value || "replace";
}
function syncMarkupFields() {
  const text = document.getElementById("annotationMarkupText");
  if (!text) return;
  const kind = markupKind();
  text.hidden = kind === "delete" || kind === "comment";
  text.placeholder = kind === "insert" ? "Text to insert after the selection" : "Replacement text";
}

// The selection in the open document, as a markup target, or null.
function documentSelectionTarget() {
  const selection = window.getSelection();
  if (!annotationCore?.describeTextSelection || !selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!document.getElementById("doc")?.contains(range.commonAncestorContainer)) return null;
  return annotationCore.describeTextSelection(range, document.querySelector("main") || document.body);
}

// Draws the page's text markups. Only when they or the page changed: drawing changes the page, and
// those changes are taken off the observer so they don't trigger another render.
function renderDocMarkups(onPage) {
  const doc = document.getElementById("doc");
  if (!doc || !annotationCore?.applyMarkups) return;
  const items = onPage.filter((a) => a?.target?.markup && !a.done);
  const key = `${annotationPagePath()}|${JSON.stringify(items.map((a) => [a.id, a.note, a.target.markup]))}`;
  const drawn = doc.querySelector("[data-markup-id]");
  if (doc.dataset.markupKey === key && (drawn || !items.length)) return;
  annotationCore.clearMarkups();
  annotationCore.applyMarkups(items);
  doc.dataset.markupKey = key;
  annotationState.observer?.takeRecords();
}

// ---- Suggest mode: edit the text in place; Done turns the edits into markup annotations -------
// Each block of the page (paragraph, list item, cell, heading) becomes editable as plain text; the
// page's own links and views don't react while it is. On Done, every block whose text changed is
// compared with its original text word by word (annotation-core.mjs markupsForEdit), each change is
// saved as an annotation, and the page is shown again as the file has it, with the changes drawn on
// it as markup. Cancel discards the edits. The file is never changed.
let suggestSession = null;

// Suggest is offered on a document with prose to edit (DocumentInfo.prose): not on a view, the
// app, Home or a page that could not be opened (no document). Follows the open document; while
// suggesting, the button is Done and stays.
function showSuggestFor(info) {
  const button = document.getElementById("suggestMode");
  if (button && !suggestSession) button.hidden = !info?.prose;
}

function setSuggestButtons(on) {
  const button = document.getElementById("suggestMode");
  const cancel = document.getElementById("suggestCancel");
  if (button) {
    button.textContent = on ? "✓ Done" : "✍ Suggest";
    button.title = on ? "Done: save your edits as suggestions (markup); the file is not changed" : "Suggest edits: change the text in place; your edits become markup, and the file is not changed";
    button.classList.toggle("is-suggesting", on);
  }
  if (cancel) cancel.hidden = !on;
  document.body.classList.toggle("suggest-mode", on);
  if (on) pageMode?.enter(Mode.Suggest); else pageMode?.leave(Mode.Suggest);
  if (!on) showSuggestFor(currentDocument?.document);
}

function startSuggest() {
  const doc = document.getElementById("doc");
  if (!doc || !annotationCore?.editableBlocks || suggestSession) return;
  if (annotationState.mode) setAnnotationMode(false);
  // Edit the page as the file has it: existing markup comes off while editing.
  annotationCore.clearMarkups();
  doc.dataset.markupKey = "";
  annotationState.suggesting = true;
  annotationState.observer?.takeRecords();
  const blocks = annotationCore.editableBlocks(document, document.querySelector("main") || document.body);
  if (!blocks.length) { annotationState.suggesting = false; setAnnotationStatus("Nothing on this page can be edited.", true); return; }
  suggestSession = { pagePath: annotationPagePath(), blocks };
  for (const { block } of blocks) {
    block.setAttribute("contenteditable", "plaintext-only");
    if (block.contentEditable !== "plaintext-only") block.setAttribute("contenteditable", "true");
    block.classList.add("suggest-editable");
  }
  setSuggestButtons(true);
  blocks[0].block.focus();
}

async function finishSuggest(save) {
  const session = suggestSession;
  if (!session) return;
  suggestSession = null;
  const items = [];
  for (const { block, target, text } of session.blocks) {
    const now = save ? annotationCore.blockText(block) : text;
    block.removeAttribute("contenteditable");
    block.classList.remove("suggest-editable");
    if (now === text) continue;
    for (const markup of annotationCore.markupsForEdit(text, now)) {
      items.push({ pagePath: session.pagePath, note: annotationCore.describeMarkup(markup), target: { ...target, markup }, screenshot: null });
    }
  }
  setSuggestButtons(false);
  annotationState.suggesting = false;
  try {
    for (const item of items) await postAnnotation(item);
    setAnnotationStatus(!save ? "Edits discarded." : items.length ? `${items.length} suggestion${items.length === 1 ? "" : "s"} saved as annotations; the file is unchanged.` : "No changes.");
  } catch (err) {
    setAnnotationStatus(`Saving the suggestions failed: ${String(err)}`, true);
  }
  // The page as the file has it again, with the suggestions drawn on it. (Emptied first: the file is
  // unchanged, and loadFile keeps a page whose document didn't change, which would keep the edits.)
  const doc = document.getElementById("doc");
  if (doc) doc.innerHTML = "";
  await loadFile(session.pagePath, { historyMode: "none" });
  await fetchAnnotations();
}

function closeAnnotationEditor(options = {}) {
  annotationState.editing = null;
  annotationState.editingAnnotationId = null;
  annotationState.editingPagePath = null;
  annotationState.screenshot = null;
  renderAnnotationScreenshotPreview();
  if (!options.preserveAppPagePath) annotationState.appPagePath = null;
  const editor = document.getElementById("annotationEditor");
  if (editor) editor.hidden = true;
  syncAnnotationEditorActions();
  setAnnotationMode(false);
  annotationState.listRenderKey = "";
  renderAnnotationsForPage();
}

// A screenshot value is either a fresh capture (data:image/...;base64,...) or a saved
// annotation's app-relative path (work/notes/<id>.png, see routes.js's
// persistAnnotationScreenshot) — only the latter needs routing through the server's
// /api/annotation-screenshot to become a loadable <img src>.
function screenshotSrc(value) {
  if (!value) return "";
  return value.startsWith("data:") ? value : projectApiUrl(`/api/annotation-screenshot?path=${encodeURIComponent(value)}`);
}

function renderAnnotationScreenshotPreview() {
  const wrap = document.getElementById("annotationScreenshotPreview");
  const img = document.getElementById("annotationScreenshotImg");
  if (!wrap || !img) return;
  if (annotationState.screenshot) {
    img.src = screenshotSrc(annotationState.screenshot);
    wrap.hidden = false;
  } else {
    img.src = "";
    wrap.hidden = true;
  }
}

// Captures the current tab/screen via getDisplayMedia (a real screen capture, not a DOM-to-
// canvas render — more accurate, and no extra vendored library, at the cost of a one-time
// permission prompt per capture). Grabs exactly one frame from the resulting track, then stops
// the stream immediately — this is a snapshot, not a recording, so nothing keeps sharing after
// the click.
async function captureAnnotationScreenshot() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    setAnnotationStatus("Screenshot capture isn't supported in this browser.", true);
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser" }, audio: false, preferCurrentTab: true });
  } catch (err) {
    // The user cancelled the picker or denied permission — not an error worth surfacing loudly.
    if (err?.name !== "NotAllowedError") setAnnotationStatus(`Screenshot failed: ${String(err)}`, true);
    return;
  }
  try {
    // Draw the stream's current frame into an offscreen <video> then a canvas, rather than the
    // ImageCapture API (unsupported in Firefox, and can return a black/empty first frame before
    // the track has actually started producing images) — waiting for loadedmetadata + a frame
    // callback (or a short timeout fallback) avoids that race.
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((resolve) => {
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(() => resolve());
      else setTimeout(resolve, 150);
    });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    annotationState.screenshot = canvas.toDataURL("image/png");
    renderAnnotationScreenshotPreview();
    setAnnotationStatus("Screenshot captured.");
  } catch (err) {
    setAnnotationStatus(`Screenshot failed: ${String(err)}`, true);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}

function setAnnotationMode(enabled) {
  annotationState.mode = Boolean(enabled);
  document.body.classList.toggle("annotation-mode", annotationState.mode);
  if (annotationState.mode) pageMode?.enter(Mode.Annotate); else pageMode?.leave(Mode.Annotate);
  const button = document.getElementById("annotationMode");
  if (button) {
    // The button shows the annotation icon; its label (for screen readers and tests) and tooltip
    // say the mode, and a highlight shows it while annotating.
    const label = button.querySelector(".annotation-mode-label") || button;
    label.textContent = annotationState.mode ? "Annotating: click an element" : "Annotate";
    button.title = annotationState.mode ? "Annotating: click part of the page, or select text to mark it up (click again to stop)" : "Annotate: click part of the page, or select text to mark it up";
    button.classList.toggle("is-annotating", annotationState.mode);
  }
  const section = document.getElementById("details-page-annotations-section");
  if (section && annotationState.mode) section.hidden = false;
  else if (section) renderAnnotationsForPage();
  // When the live App view is open, the right-panel Annotate button must also
  // drive the app: forward the mode INTO the iframe so the app-side bridge
  // captures the next click. (Without this the button only flips WB-local state
  // and has no effect on the app.) Same message the toolbar Annotate sends.
  const frame = document.getElementById("appFrame");
  if (frame && frame.contentWindow) {
    try {
      frame.contentWindow.postMessage(
        { type: "mde-annotate-mode", enabled: annotationState.mode }, "*");
    } catch (_) { /* cross-origin: app receives via its own message listener */ }
  }
}

// "Annotations" full list view: every annotation across the whole project, in the main #doc
// panel — reached by clicking the header Annotation Bar's count badge, or by direct navigation
// to __annotations__.
export async function loadAnnotationsView(options = {}) {
  const historyMode = options.historyMode || "push";
  events.emit(WorkbenchEvent.ViewShown, { view: "annotations" });
  setCurrentPath("__annotations__");
  syncBrowserHistory(getCurrentPath(), historyMode);
  document.getElementById("docTitle").textContent = "Annotations";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  if (!annotationState.annotations.length) await fetchAnnotations();
  const all = sortedAnnotations();

  doc.innerHTML = `
    <div class="types-view">
      <header class="types-view-header">
        <h1>Annotations</h1>
        <p class="types-view-subtitle">${all.length} note${all.length === 1 ? "" : "s"} across the project.</p>
      </header>
      ${all.length ? `<ul class="current-changes-list">
        ${all.map((a) => `
          <li class="current-changes-item">
            <a href="#" class="trace-artifact-link" data-annotations-view-open="${escapeHtml(a.id || "")}" data-workbench-file="${escapeHtml(a.pagePath || "")}">${escapeHtml(a.pagePath || "dashboard")}</a>
            <span class="current-changes-label">${escapeHtml(a.note || "")}</span>
            ${a.screenshot ? `<img class="annotation-note-thumb" src="${escapeHtml(screenshotSrc(a.screenshot))}" alt="">` : ""}
          </li>`).join("")}
      </ul>` : `<p class="empty-state">No annotations yet.</p>`}
    </div>`;

  doc.querySelectorAll("[data-annotations-view-open]").forEach((link) => {
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      const id = link.dataset.annotationsViewOpen;
      const pagePath = link.dataset.workbenchFile;
      if (pagePath) await loadFile(pagePath);
      if (id) await openAnnotationContext(id);
    });
  });
}

// The DOM event wiring for this feature's own controls (annotate toggle,
// editor save/cancel/delete/done, screenshot capture, the global capture-mode click
// handler, and the scroll/resize/mutation-observer re-render triggers).
async function initAnnotations() {
  if (!document.getElementById("details-page-annotations-section")) return;
  try {
    annotationCore = await import("/annotation-core.mjs");
  } catch (err) {
    console.warn("Annotations module unavailable; annotations feature disabled.", err);
    return;
  }
  annotationApi = buildAnnotationApi();
  currentDocument?.follow(showSuggestFor);
  document.getElementById("annotationMode")?.addEventListener("click", () => {
    // Text already selected in the document: Annotate marks it up straight away.
    const selected = !annotationState.mode && documentSelectionTarget();
    if (selected) { events?.emit(WorkbenchEvent.PageWorkStarted, { by: Mode.Annotate }); openAnnotationEditor(selected); return; }
    setAnnotationMode(!annotationState.mode);
  });
  const countButton = document.getElementById("annotationCountBtn");
  countButton?.addEventListener("click", () => loadAnnotationsView());
  if (countButton) countButton.disabled = false;
  document.getElementById("annotationCancel")?.addEventListener("click", closeAnnotationEditor);
  document.getElementById("detailsPageAnnotationList")?.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const sendButton = target.closest("[data-annotation-send]");
    if (sendButton) {
      event.preventDefault();
      event.stopPropagation();
      await sendToAgent(sendButton.dataset.annotationSend);
      return;
    }
    const editButton = target.closest("[data-annotation-edit]");
    if (editButton) {
      event.preventDefault();
      event.stopPropagation();
      await openAnnotationContext(editButton.dataset.annotationEdit);
      return;
    }
    const focusButton = target.closest("[data-annotation-focus]");
    if (focusButton) {
      event.preventDefault();
      event.stopPropagation();
      // Focus only — go to the marker on the page, do NOT open the editor.
      await focusAnnotation(focusButton.dataset.annotationFocus);
    }
  });
  document.getElementById("annotationScreenshot")?.addEventListener("click", () => { captureAnnotationScreenshot(); });
  document.getElementById("annotationScreenshotRemove")?.addEventListener("click", () => {
    annotationState.screenshot = null;
    renderAnnotationScreenshotPreview();
  });
  document.getElementById("annotationSave")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const note = document.getElementById("annotationNote");
    if (!annotationState.editing) {
      setAnnotationStatus("Cannot save annotation: no target is selected.", true);
      return;
    }
    // Text markup: the proposed change goes into the target; the note says why, or, left empty,
    // what the change is.
    if (annotationState.editing.markup) {
      const kind = markupKind();
      const text = document.getElementById("annotationMarkupText")?.value || "";
      if ((kind === "replace" || kind === "insert") && !text.trim()) {
        setAnnotationStatus(kind === "insert" ? "Enter the text to insert." : "Enter the replacement text.", true);
        document.getElementById("annotationMarkupText")?.focus();
        return;
      }
      const markup = { ...annotationState.editing.markup, kind, text: kind === "replace" || kind === "insert" ? text : "" };
      annotationState.editing = { ...annotationState.editing, markup };
      if (note && !note.value.trim()) note.value = annotationCore.describeMarkup(markup);
    }
    if (!note || !note.value.trim()) {
      setAnnotationStatus("Enter a note before saving.", true);
      note?.focus();
      return;
    }
    if (button instanceof HTMLButtonElement) button.disabled = true;
    setAnnotationStatus("Saving annotation...");
    const savedAppPagePath = annotationState.appPagePath;
    const pagePath = annotationPagePath();
    try {
      if (annotationState.editingAnnotationId) {
        await updateAnnotation(annotationState.editingAnnotationId, {
          note: note.value.trim(),
          target: annotationState.editing,
          screenshot: annotationState.screenshot,
        });
      } else {
        await postAnnotation({
          pagePath,
          note: note.value.trim(),
          target: annotationState.editing,
          screenshot: annotationState.screenshot,
        });
      }
      closeAnnotationEditor({ preserveAppPagePath: Boolean(savedAppPagePath) });
      await fetchAnnotations();
      if (savedAppPagePath) annotationState.appPagePath = null;
      setAnnotationStatus("Annotation saved.");
    } catch (err) {
      console.error("[workbench] annotation save failed", err);
      setAnnotationStatus(`Annotation save failed: ${String(err)}`, true);
    } finally {
      if (button instanceof HTMLButtonElement) button.disabled = false;
    }
  });
  document.getElementById("annotationDelete")?.addEventListener("click", async () => {
    const annotationId = annotationState.editingAnnotationId;
    if (!annotationId) return;
    setAnnotationStatus("Deleting annotation...");
    try {
      await deleteAnnotation(annotationId);
      closeAnnotationEditor();
      await fetchAnnotations();
      setAnnotationStatus("Annotation deleted.");
    } catch (err) {
      console.error("[workbench] annotation delete failed", err);
      setAnnotationStatus(`Annotation delete failed: ${String(err)}`, true);
    }
  });
  document.getElementById("annotationDone")?.addEventListener("click", async () => {
    const annotationId = annotationState.editingAnnotationId;
    if (!annotationId) return;
    setAnnotationStatus("Updating annotation...");
    try {
      await toggleAnnotationDone(annotationId);
      closeAnnotationEditor();
      setAnnotationStatus("Annotation updated.");
    } catch (err) {
      console.error("[workbench] annotation close failed", err);
      setAnnotationStatus(`Annotation update failed: ${String(err)}`, true);
    }
  });
  document.querySelectorAll('input[name="annotationMarkupKind"]').forEach((r) => r.addEventListener("change", syncMarkupFields));
  document.getElementById("suggestMode")?.addEventListener("click", () => (suggestSession ? finishSuggest(true) : startSuggest()));
  document.getElementById("suggestCancel")?.addEventListener("click", () => finishSuggest(false));
  // While suggesting, the page's own links and views don't react (a click would leave the page and
  // lose the edits), and Enter doesn't split a block: a block's text is what is being edited.
  const docEl = document.getElementById("doc");
  docEl?.addEventListener("click", (event) => {
    if (!suggestSession || !(event.target instanceof Element)) return;
    if (event.target.closest("a, [data-workbench-file], button")) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  docEl?.addEventListener("keydown", (event) => {
    if (suggestSession && event.key === "Enter") event.preventDefault();
    if (suggestSession && event.key === "Escape") finishSuggest(false);
  });
  // A drawn markup opens its annotation.
  document.getElementById("doc")?.addEventListener("click", (event) => {
    const mark = event.target instanceof Element ? event.target.closest("[data-markup-id]") : null;
    if (!mark || annotationState.mode) return;
    event.preventDefault();
    openAnnotationContext(mark.dataset.markupId);
  });
  document.addEventListener("click", (event) => {
    if (!annotationState.mode) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("[data-annotations-ui]")) return;
    event.preventDefault();
    event.stopPropagation();
    const root = document.querySelector("main") || document.body;
    setAnnotationMode(false);
    // Text selected in the document: a markup on that text; otherwise a note on the clicked element.
    openAnnotationEditor(documentSelectionTarget() || describeAnnotationTarget(target, root));
  }, true);
  window.addEventListener("resize", scheduleAnnotationsRender);
  window.addEventListener("scroll", scheduleAnnotationsRender, true);
  const main = document.querySelector("main");
  if (main) {
    annotationState.observer = new MutationObserver((mutations) => {
      // A Workbench refresh is rebuilding the page: no check until it returns; it renders once then.
      // Nor while the reader is editing the page in Suggest mode: each keystroke changes it.
      if (window.mdeRefreshing || annotationState.suggesting) return;
      const outside = mutations.filter((mutation) => {
        const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
        return !target || !target.closest("[data-annotations-ui]");
      });
      // Tracing a render loop: window.mdeMutationLog = true prints each change that triggers a
      // re-render (what changed, and where). A change the render itself makes, repeated every
      // ~80 ms, is the loop; DevTools' Elements → <main> → Break on → subtree/attribute
      // modifications then stops at the line that writes it.
      if (window.mdeMutationLog && outside.length) {
        const where = (n) => { const e = n instanceof Element ? n : n?.parentElement; return e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${e.classList?.length ? `.${[...e.classList].join(".")}` : ""}` : String(n); };
        for (const m of outside) console.log("[annotations] re-render after", m.type, m.attributeName || "", where(m.target), m.addedNodes.length ? `+${m.addedNodes.length}` : "", m.removedNodes.length ? `-${m.removedNodes.length}` : "");
      }
      if (outside.length) scheduleAnnotationsRender();
    });
    annotationState.observer.observe(main, { subtree: true, childList: true, attributes: true });
  }
  fetchAnnotations();
}
