// Router-owned route state and active-view lifetime.
let currentPath = null;
let activeView = null;
export function getCurrentPath() { return currentPath; }
export function setCurrentPath(path) {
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
  return view;
}
export function disposeCurrentView() { activeView?.dispose(); activeView = null; }

export function canReloadCurrentView() { return activeView?.canReload?.() !== false; }
