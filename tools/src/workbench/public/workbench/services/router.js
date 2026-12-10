// Router-owned route state and active-view lifetime.
let currentPath = null;
let activeView = null;
export function getCurrentPath() { return currentPath; }

// Tracing a navigation nobody asked for (the page moving to another file by itself): every change
// of page that no click or key caused is kept in window.mdeNavLog (the last 30, newest last, and in
// sessionStorage, so it survives a reload), each with where it went, where it was, and the code that
// did it, and is reported in the console. After it happens, type mdeNavLog in the console.
const NAV_LOG_KEY = "mde-workbench:nav-log";
if (typeof window !== "undefined") {
  try { window.mdeNavLog = JSON.parse(sessionStorage.getItem(NAV_LOG_KEY) || "[]"); } catch { window.mdeNavLog = []; }
}
function traceNavigation(from, to) {
  if (typeof window === "undefined") return; // run outside a browser (the router's own tests)
  if (from === to || from === null) return; // the first page, or the same page reloaded
  if (navigator.userActivation?.isActive) return; // the user clicked or typed just now
  // Or the navigation runs inside the user's own click or key handler, however long it took to get
  // here (the browser's "just now" lasts a few seconds; a slow handler outlives it).
  const event = window.event;
  if (event?.isTrusted && /^(click|auxclick|dblclick|mouse|pointer|key|touch|submit|popstate)/.test(event.type)) return;
  const entry = { at: new Date().toISOString(), from, to, stack: (new Error().stack || "").split("\n").slice(3, 12).map((l) => l.trim()).join(" ← ") };
  window.mdeNavLog.push(entry);
  if (window.mdeNavLog.length > 30) window.mdeNavLog.shift();
  try { sessionStorage.setItem(NAV_LOG_KEY, JSON.stringify(window.mdeNavLog)); } catch { /* full or blocked */ }
  console.warn(`[workbench] navigated by itself: ${from} → ${to}`, entry.stack);
}

export function setCurrentPath(path) {
  traceNavigation(currentPath, path);
  activeView?.dispose();
  currentPath = path;
  const controller = new AbortController();
  const cleanups = new Set();
  const view = {
    path, signal: controller.signal,
    isCurrent: () => activeView === view && !controller.signal.aborted,
    onDispose(cleanup) { if (controller.signal.aborted) cleanup(); else cleanups.add(cleanup); },
    dispose() {
      if (controller.signal.aborted) return;
      controller.abort();
      for (const cleanup of cleanups) { try { cleanup(); } catch (error) { console.error("View cleanup failed", error); } }
      cleanups.clear();
    },
  };
  activeView = view;
  // Announced for whoever follows the page shown (components/doc-tabs.js), without views knowing them.
  if (typeof window !== "undefined") {
    try { window.dispatchEvent(new CustomEvent("workbench:navigate", { detail: { path } })); } catch (error) { console.error("Navigation listener failed", error); }
  }
  return view;
}
export function disposeCurrentView() { activeView?.dispose(); activeView = null; }

// paths: the files changed since the last refresh (none known: an unknown change), for a view that redraws only
// when its own files change (Settings).
export function canReloadCurrentView(paths = null) { return activeView?.canReload?.(paths) !== false; }
