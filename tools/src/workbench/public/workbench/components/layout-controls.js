// Nav-panel collapse + right-panel collapse/resize chrome — self-contained aside from one
// dependency: initPanelControls() calls initRightTabs() (the Details/System tab-switching
// machinery, staying in app.js since it's not layout-specific), so that's injected the same
// callback way every other extracted module receives its app-shell dependencies.
import { CoreCommand } from "../core/CoreCommand.js";

let initRightTabs = () => {};

export function init(deps) {
  ({ initRightTabs } = deps);
  // A component that writes in the Details panel (an annotation) asks for it to be shown: opened if collapsed, on its tab.
  deps.extensions?.commands.register("core", { id: CoreCommand.ShowDetails, label: "Show the Details panel", run: () => {
    setRightCollapsed(false);
    deps.setRightTab?.("details");
  } });
}

function setNavCollapsed(collapsed) {
  document.body.classList.toggle("nav-collapsed", collapsed);
  const btn = document.getElementById("navToggle");
  if (btn) btn.setAttribute("aria-expanded", String(!collapsed));
  if (isNarrow()) return; // on a phone a panel is a passing overlay: never remember it open
  try {
    localStorage.setItem("mde-workbench:nav-collapsed", collapsed ? "1" : "0");
  } catch (_) { /* storage unavailable; ignore */ }
}

// Below this width the side panels stop being resizable grid columns and
// become full-height overlays (see style.css's "Responsive layout" section)
// — showing one by default there would cover most of the screen, so a first
// visit at this width should start collapsed regardless of the desktop
// default. A user's own explicit choice (the localStorage entry below) wins
// on later visits at desktop width only; at this width a panel always starts
// closed (see initNarrowLayout).
const NARROW_LAYOUT_MEDIA = "(max-width: 900px)";
const isNarrow = () => window.matchMedia(NARROW_LAYOUT_MEDIA).matches;
// The right panel has no column below 1100px (style.css): up to there it is an overlay too, starting
// closed and opened with its ⟨⟨ button, while the navigation stays a column down to 900px.
const RIGHT_OVERLAY_MEDIA = "(max-width: 1100px)";
const isRightOverlay = () => window.matchMedia(RIGHT_OVERLAY_MEDIA).matches;

// On a phone the panels are overlays over the page, so they start closed on every visit (a
// remembered "open" would cover the page on load), and close again once they have done their job:
// a file or shortcut picked in the navigation, or a tap on the dimmed page beside a panel.
// The overlays hang under the header, whose height varies as it wraps; it is measured, not assumed.
function initNarrowLayout() {
  const header = document.querySelector("header");
  if (header && "ResizeObserver" in window) {
    new ResizeObserver(() => {
      document.documentElement.style.setProperty("--workbench-header-h", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    }).observe(header);
  }
  const closeBoth = () => { setNavCollapsed(true); setRightCollapsed(true); };
  window.matchMedia(NARROW_LAYOUT_MEDIA).addEventListener("change", (e) => { if (e.matches) closeBoth(); });
  window.matchMedia(RIGHT_OVERLAY_MEDIA).addEventListener("change", (e) => { if (e.matches) setRightCollapsed(true); });
  // Above the phone width there is no dimmed backdrop: a tap outside the open right panel closes it.
  document.addEventListener("click", (e) => {
    if (!isNarrow() && isRightOverlay() && !document.body.classList.contains("right-collapsed")
      && !e.target.closest("aside.right, #rightExpand")) setRightCollapsed(true);
  });
  // The dimmed backdrop is the body's ::before/::after, so a tap on it targets the body itself.
  document.addEventListener("click", (e) => { if (isNarrow() && e.target === document.body) closeBoth(); });
  const left = document.querySelector("aside.left");
  if (left) {
    left.addEventListener("click", (e) => {
      if (isNarrow() && e.target.closest("a.file-link, .nav-shortcut, [data-nav-kind]")) setNavCollapsed(true);
    });
  }
}

export function initNavToggle() {
  let collapsed = isNarrow();
  try {
    const stored = localStorage.getItem("mde-workbench:nav-collapsed");
    if (stored !== null && !collapsed) collapsed = stored === "1";
  } catch (_) { /* ignore */ }
  setNavCollapsed(collapsed);
  initNarrowLayout();

  const btn = document.getElementById("navToggle");
  if (btn) {
    btn.addEventListener("click", () => {
      setNavCollapsed(!document.body.classList.contains("nav-collapsed"));
    });
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
      e.preventDefault();
      setNavCollapsed(!document.body.classList.contains("nav-collapsed"));
    }
  });
}

/* ---------- Right-panel collapse + both-panel resize -------------------- */

const RIGHT_COLLAPSE_KEY = "mde-workbench:right-collapsed";
const LEFT_WIDTH_KEY     = "mde-workbench:left-width";
const RIGHT_WIDTH_KEY    = "mde-workbench:right-width";
const PANEL_MIN_PX       = 160;
const PANEL_MAX_PX       = 800;

function setRightCollapsed(collapsed) {
  document.body.classList.toggle("right-collapsed", collapsed);
  if (isRightOverlay()) return; // an overlay: never remember it open
  try {
    localStorage.setItem(RIGHT_COLLAPSE_KEY, collapsed ? "1" : "0");
  } catch (_) { /* ignore */ }
}

function clampPanelWidth(px) {
  return Math.max(PANEL_MIN_PX, Math.min(PANEL_MAX_PX, px));
}

function applyPanelWidths() {
  try {
    const left  = parseInt(localStorage.getItem(LEFT_WIDTH_KEY) || "", 10);
    const right = parseInt(localStorage.getItem(RIGHT_WIDTH_KEY) || "", 10);
    if (Number.isFinite(left)) {
      document.body.style.setProperty("--left-w",  clampPanelWidth(left) + "px");
    }
    if (Number.isFinite(right)) {
      document.body.style.setProperty("--right-w", clampPanelWidth(right) + "px");
    }
  } catch (_) { /* ignore */ }
}

function makeResizer(handleEl, side) {
  // side === "left"  → drag changes --left-w
  // side === "right" → drag changes --right-w  (note: dragging RIGHT increases right panel WIDTH,
  //                    so we read main's right edge and subtract clientX)
  let dragging = false;
  let mainEl = null;

  handleEl.addEventListener("mousedown", (e) => {
    e.preventDefault();
    dragging = true;
    mainEl = document.querySelector("main");
    handleEl.classList.add("active");
    mainEl.classList.add("resizing");
    document.body.style.cursor = "col-resize";
  });

  document.addEventListener("mousemove", (e) => {
    if (!dragging || !mainEl) return;
    const rect = mainEl.getBoundingClientRect();
    let newWidthPx;
    if (side === "left") {
      newWidthPx = e.clientX - rect.left;
    } else {
      newWidthPx = rect.right - e.clientX;
    }
    newWidthPx = clampPanelWidth(newWidthPx);
    const varName = side === "left" ? "--left-w" : "--right-w";
    document.body.style.setProperty(varName, newWidthPx + "px");
    const storageKey = side === "left" ? LEFT_WIDTH_KEY : RIGHT_WIDTH_KEY;
    try { localStorage.setItem(storageKey, String(Math.round(newWidthPx))); } catch (_) { /* ignore */ }
  });

  document.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    handleEl.classList.remove("active");
    if (mainEl) mainEl.classList.remove("resizing");
    document.body.style.cursor = "";
    mainEl = null;
  });
}

/* ---------- Document column width ------------------------------------------ */

// A document column held to a maximum width (the Review theme: 880px, centred) is widened or
// narrowed by dragging its right edge. It stays centred, so the width is twice the distance from
// its centre to the pointer. The width is --doc-max-w on the root, remembered; a double-click on
// the edge goes back to the theme's width. With no maximum width (the other themes) the column
// already fills the panel, and the edge does nothing.
const DOC_WIDTH_KEY = "mde-workbench:doc-width";
const DOC_WIDTH_MIN_PX = 480;
const DOC_EDGE_PX = 8;

function docHasMaxWidth(doc) {
  return getComputedStyle(doc).maxWidth !== "none";
}

function setDocWidth(px) {
  const root = document.documentElement;
  if (px == null) { root.style.removeProperty("--doc-max-w"); return; }
  root.style.setProperty("--doc-max-w", Math.round(px) + "px");
}

function onDocEdge(doc, e) {
  const rect = doc.getBoundingClientRect();
  return e.clientX >= rect.right - DOC_EDGE_PX && e.clientX <= rect.right + 2 && docHasMaxWidth(doc);
}

export function initDocWidthResize() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  try {
    const stored = parseInt(localStorage.getItem(DOC_WIDTH_KEY) || "", 10);
    if (Number.isFinite(stored)) setDocWidth(Math.max(DOC_WIDTH_MIN_PX, stored));
  } catch (_) { /* ignore */ }

  let dragging = false;
  doc.addEventListener("mousemove", (e) => {
    if (!dragging) doc.classList.toggle("doc-width-edge", onDocEdge(doc, e));
  });
  doc.addEventListener("mouseleave", () => { if (!dragging) doc.classList.remove("doc-width-edge"); });
  doc.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || !onDocEdge(doc, e)) return;
    e.preventDefault();
    dragging = true;
    document.body.classList.add("doc-width-resizing");
  });
  doc.addEventListener("dblclick", (e) => {
    if (!onDocEdge(doc, e)) return;
    setDocWidth(null);
    try { localStorage.removeItem(DOC_WIDTH_KEY); } catch (_) { /* ignore */ }
  });
  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const rect = doc.getBoundingClientRect();
    const available = doc.parentElement ? doc.parentElement.clientWidth : window.innerWidth;
    const width = Math.max(DOC_WIDTH_MIN_PX, Math.min(available, 2 * (e.clientX - (rect.left + rect.width / 2))));
    setDocWidth(width);
  });
  document.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove("doc-width-resizing");
    doc.classList.remove("doc-width-edge");
    const value = getComputedStyle(document.documentElement).getPropertyValue("--doc-max-w").trim();
    try { if (value) localStorage.setItem(DOC_WIDTH_KEY, String(parseInt(value, 10))); } catch (_) { /* ignore */ }
  });
}

export function initPanelControls() {
  // Restore widths first so the initial paint uses persisted values.
  applyPanelWidths();
  initDocWidthResize();

  // Right collapse state. Same narrow-viewport first-visit default as the
  // left panel (see NARROW_LAYOUT_MEDIA above initNavToggle) — a stored
  // user choice still wins over it.
  let rightCollapsed = isRightOverlay();
  try {
    const stored = localStorage.getItem(RIGHT_COLLAPSE_KEY);
    if (stored !== null && !rightCollapsed) rightCollapsed = stored === "1";
  } catch (_) { /* ignore */ }
  setRightCollapsed(rightCollapsed);

  const rightToggle  = document.getElementById("rightToggle");
  const rightExpand  = document.getElementById("rightExpand");
  if (rightToggle) {
    rightToggle.addEventListener("click", () => setRightCollapsed(true));
  }
  if (rightExpand) {
    rightExpand.addEventListener("click", () => setRightCollapsed(false));
  }

  // Right-panel tabs (Annotations / Trace).
  initRightTabs();

  // Resize handles.
  const leftResizer  = document.getElementById("leftResizer");
  const rightResizer = document.getElementById("rightResizer");
  if (leftResizer)  makeResizer(leftResizer,  "left");
  if (rightResizer) makeResizer(rightResizer, "right");

  // Keyboard shortcut for right panel: Ctrl/Cmd + Shift + B → toggle right.
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
      e.preventDefault();
      setRightCollapsed(!document.body.classList.contains("right-collapsed"));
    }
  });
}
