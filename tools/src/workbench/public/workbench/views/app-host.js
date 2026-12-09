// Live app view — extracted from app.js: the persistent #appHost iframe, Start/Refresh controls,
// app status pill, and the postMessage bridge. The bridge reports the embedded page to the core
// (CurrentPage, and the Embedded* events); it calls no other component.

import { getJson, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";
import { WorkbenchEvent } from "../core/extensions/WorkbenchEvent.js";

let exitDocEdit = () => {};
let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let applyNavSelection = () => {};
/** @type {import("../core/extensions/EventBus.js").EventBus | null} */
let events = null;
/** @type {import("../core/CurrentPage.js").CurrentPage | null} */
let currentPage = null;
// The app view's navigation path: what CurrentPage pairs the embedded page with.
const APP_VIEW = "app";

export function init(deps) {
  ({ exitDocEdit, syncBrowserHistory, renderBreadcrumb, clearTracePanel, loadFileDetails, applyNavSelection, currentPage } = deps);
  events = deps.extensions.events;
  // Another view took the main panel: the app host steps aside.
  events.on(WorkbenchEvent.ViewShown, ({ view }) => { if (view !== APP_VIEW) hideAppHost(); });
  // A component asks for an embedded page ("app:<route>"): show the app at that route.
  events.on(WorkbenchEvent.OpenEmbeddedPage, ({ pagePath }) => { if (String(pagePath || "").startsWith("app:")) showAppRoute(pagePath.slice("app:".length) || "/"); });
}

// Opens the app view if it isn't showing, then points the iframe at `route`.
async function showAppRoute(route) {
  if (getCurrentPath() !== APP_VIEW) await loadApp();
  const frame = document.getElementById("appFrame");
  if (!frame || !appBaseUrl) return;
  // An ABSOLUTE url from the known app origin: never read or assign contentWindow.location
  // (cross-origin throws; a freshly reloaded iframe is about:blank, against which a relative path
  // would resolve wrongly).
  let next;
  try { next = new URL(route, appBaseUrl).href; } catch (_) { next = appBaseUrl; }
  // Only re-point if the iframe isn't already showing that exact url.
  if (frame.src !== next) frame.src = next;
}

// The embedded page the bridge reports, as the core names it.
const embeddedPagePath = (route) => `app:${route}`;

// ---- Live app view (SPIKE) -----------------------------------------------
// Embeds the running project app in an iframe and bridges its annotations into
// the Workbench store via postMessage. The app side runs mde-annotate-bridge.js.

let appBridgeReady = false;
// The detected app origin (e.g. "http://localhost:5173"), captured on loadApp so
// focus-navigation builds absolute iframe URLs without re-detecting or guessing.
let appBaseUrl = null;
// The app's current in-iframe route (e.g. "/demo-2/employees" through the
// proxy). Drives which notes/markers show while the live app view is open.
let appCurrentRoute = null;
// The exact src the iframe was loaded with (proxy path "/demo-2/" or direct
// "http://localhost:5173"). Refresh reloads THIS — robust for both cases and
// avoids mis-resolving an absolute route against a folder base.
let appFrameSrc = null;
// True when the iframe is loaded via the same-origin workbench proxy (/<id>/),
// so the app's reported routes are already prefixed and need no rebasing.
let appViaProxy = false;

// The live-app iframe is parked in the persistent #appHost so it survives view
// switches. Show it (App view) / hide it (any other view) instead of destroying
// it, so returning to the app is instant and its in-app state is kept.
function showAppHost() {
  const host = document.getElementById("appHost");
  if (host) host.hidden = false;
}
function hideAppHost() {
  const host = document.getElementById("appHost");
  if (host) host.hidden = true;
  // Every non-loadFile view (Types, Tags, Graph, Current, Annotations,
  // Releases, Timeline, ...) calls this as its first navigation step, same as
  // loadFile does directly — so this is the one shared choke point where an
  // open markdown edit can be discarded no matter which view is being left,
  // without every future load*View function needing to remember to call
  // exitDocEdit itself.
  exitDocEdit({ discard: true });
}

// Update the app-view status pill (loading / loaded / failed) without clobbering
// the URL it shows. A frame that stays on "loading" is the visible signal that
// the iframe never rendered (e.g. blocked by X-Frame-Options or a 404 base path).
// ALL #appStatus writers must go through this — assigning textContent on the
// container destroys the pill's child spans and every later update silently
// no-ops. `message` renders beside the dot/label/url (textContent: XSS-safe).
function setAppStatus(state, message) {
  const el = document.getElementById("appStatus");
  if (!el) return;
  if (state) {
    el.classList.remove("app-status-loading", "app-status-loaded", "app-status-failed");
    el.classList.add(`app-status-${state}`);
    const label = el.querySelector(".app-status-label");
    if (label) label.textContent = state === "loaded" ? "loaded" : state === "failed" ? "failed" : "loading";
  }
  const msg = el.querySelector(".app-status-msg");
  if (msg) msg.textContent = message || "";
}

function appIframePagePath(fallback = "/") {
  const frame = document.getElementById("appFrame");
  let path = "";
  try {
    // Same-origin proxy iframes expose the real document URL; use that so app
    // annotations keep the app folder, e.g. /demo-2/employees.
    const href = frame?.contentWindow?.location?.href || frame?.contentDocument?.URL || "";
    if (href && href !== "about:blank") {
      const url = new URL(href, location.origin);
      path = `${url.pathname}${url.search}${url.hash}`;
    }
  } catch (_) {
    // Direct-port iframes may be cross-origin; fall back to the bridge payload.
  }
  path = path || fallback || "/";
  return path.charAt(0) === "/" ? path : `/${path}`;
}

async function loadApp(options = {}) {
  const historyMode = options.historyMode || "push";
  exitDocEdit({ discard: true });
  setCurrentPath("app");
  syncBrowserHistory(getCurrentPath(), historyMode);
  document.getElementById("docTitle").textContent = "Live App";
  renderBreadcrumb("app/");
  clearTracePanel();
  loadFileDetails("", { force: true });

  const doc = document.getElementById("doc");
  doc.innerHTML = `<p class="empty-state">Loading app info…</p>`;

  // Use the light /api/app/view (filesystem-only) — NOT /api/dashboard, which
  // blocks on the full text index (_ready) and made opening the App view wait
  // for the whole project to finish indexing. "Open in tab" was instant because
  // it uses app.url directly; now the iframe path is too.
  let app;
  try {
    app = await getJson("/api/app/view");
  } catch (err) {
    doc.innerHTML = `<p class="empty-state">Failed to load app info: ${escapeHtml(String(err))}</p>`;
    return;
  }
  if (!app || !app.available || !app.url) {
    hideAppHost();
    doc.innerHTML = `<p class="empty-state">No runnable app detected for this project.</p>`;
    return;
  }
  // Load the app through the workbench's same-origin proxy (/<project-id>/) when
  // available: same-origin makes the annotation bridge reliable and hides the
  // app's internal port. Fall back to the direct port URL if no proxy path.
  // "Open in tab" always uses the direct URL (a new tab is its own origin).
  const frameSrc = app.proxyUrl || app.url;
  appViaProxy = Boolean(app.proxyUrl);
  appFrameSrc = frameSrc;
  // appBaseUrl drives focus-navigation. Proxy case: our origin + the folder,
  // keeping the trailing slash so a relative route resolves UNDER /<id>/ (an
  // absolute "/route" against ".../demo-2" would drop the folder and load the
  // workbench root). Direct case: the app's own origin.
  try {
    appBaseUrl = app.proxyUrl
      ? new URL(app.proxyUrl, location.origin).href   // e.g. http://host:8081/demo-2/
      : new URL(app.url).origin;
  } catch (_) { appBaseUrl = app.url; }

  // Toolbar lives in #doc (cheap to rebuild). The iframe lives in the PERSISTENT
  // #appHost so it survives view switches — returning to the App view re-shows
  // the already-loaded app instantly (in-app route preserved) instead of a cold
  // reload. The iframe is only (re)created when the project/src changes.
  doc.innerHTML = `
    <div class="app-view">
      <div class="app-view-toolbar" data-annotations-ui>
        <button id="appStart" class="command-run-btn">Start</button>
        <button id="appRefresh" class="command-run-btn" title="Reload the app in the iframe">Refresh</button>
        <a href="${escapeHtml(app.url)}" target="_blank" rel="noreferrer" class="view-open-link">Open in tab ↗</a>
        <span id="appStatus" class="app-status app-status-loading"
              title="iframe requests ${escapeHtml(new URL(frameSrc, location.origin).href)}${appViaProxy ? ` — proxied to ${escapeHtml(app.url)}` : ""}">
          <span class="app-status-dot"></span>
          <span class="app-status-label">loading</span>
          <code class="app-status-url">${escapeHtml(app.url)}${appViaProxy ? ` <span class="app-status-via">via ${escapeHtml(frameSrc)}</span>` : ""}</code>
          <span class="app-status-msg"></span>
        </span>
      </div>
    </div>`;

  const appHost = document.getElementById("appHost");
  let frame = document.getElementById("appFrame");
  const sameApp = frame && frame.dataset.src === frameSrc;
  if (!sameApp) {
    // New/changed app → (re)build the iframe once into the persistent host.
    appHost.innerHTML = `
      <iframe id="appFrame" class="app-view-frame" data-src="${escapeHtml(frameSrc)}"
              src="${escapeHtml(frameSrc)}"
              style="width:100%;height:70vh;border:1px solid var(--border,#ccc);"></iframe>`;
    frame = document.getElementById("appFrame");
    appBridgeReady = false;
    // Announce our origin to the app once it loads (handshake → no WB port literal).
    // Repeat a few times to beat any bridge/listener registration race.
    frame.addEventListener("load", () => {
      setAppStatus("loaded");
      let tries = 0;
      const sayHello = () => {
        try {
          frame.contentWindow.postMessage({ type: "mde-wb-hello", origin: location.origin }, "*");
        } catch (_) { /* cross-origin: app receives via its own message listener */ }
        if (++tries < 5 && !appBridgeReady) setTimeout(sayHello, 200);
      };
      sayHello();
    });
  }
  // Show the persistent app host (it may have been hidden by another view).
  showAppHost();

  document.getElementById("appRefresh")?.addEventListener("click", () => {
    reloadAppFrame();
    setAppStatus("loading");
  });

  document.getElementById("appStart")?.addEventListener("click", async () => {
    const status = document.getElementById("appStatus");
    setAppStatus("loading", "Starting...");
    try {
      let res = await fetch(projectApiUrl("/api/app/start"), { method: "POST" });
      let data = await res.json();
      if (!data.ok && res.status === 409 && Array.isArray(data.listeners) && data.listeners.length) {
        const summary = formatAppListeners(data.listeners);
        const kill = window.confirm(`App ports are already in use:\n\n${summary}\n\nStop these listeners and try Start again?`);
        if (!kill) {
          setAppStatus("failed", `Start failed: ${data.output || ""}`);
          return;
        }
        setAppStatus("loading", "Stopping existing app listeners...");
        const stopRes = await fetch(projectApiUrl("/api/app/stop-listeners"), { method: "POST" });
        const stopData = await stopRes.json();
        if (!stopData.ok) {
          setAppStatus("failed", `Stop failed: ${stopData.output || ""}`);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 800));
        setAppStatus("loading", "Starting...");
        res = await fetch(projectApiUrl("/api/app/start"), { method: "POST" });
        data = await res.json();
      }
      if (!data.ok) {
        setAppStatus("failed", `Start failed: ${data.output || ""}`);
        return;
      }
      // Poll until the app port is listening again, then auto-refresh the iframe.
      const logNote = data.logPath ? ` Log: ${data.logPath}` : "";
      setAppStatus("loading", `Started - waiting for the app to come back...${logNote}`);
      await waitForAppThenReload(status, { logPath: data.logPath || "" });
    } catch (err) {
      setAppStatus("failed", `Start error: ${String(err)}`);
    }
  });

  applyNavSelection();
}

function formatAppListeners(listeners) {
  return listeners.map((item) => {
    const pids = Array.isArray(item.pids) ? item.pids.join(", ") : "";
    const health = item.health || {};
    const healthText = health.status
      ? `, /api/health ${health.status}`
      : health.error
        ? `, /api/health ${health.error}`
        : "";
    return `Port ${item.port}${pids ? ` (pid ${pids}${healthText})` : healthText}`;
  }).join("\n");
}

// Reload the embedded app, cache-busting so a restarted dev server is re-fetched.
function reloadAppFrame() {
  const frame = document.getElementById("appFrame");
  if (!frame) return;
  let url;
  if (appViaProxy) {
    // Proxied (same-origin /<id>/): reload the exact src we loaded. The app owns
    // its own client-side routing behind the folder, so we don't rebuild a route
    // (an absolute route would resolve to the workbench root and load the WB UI).
    url = appFrameSrc || appBaseUrl;
  } else {
    if (!appBaseUrl) return;
    const route = appCurrentRoute || "/";
    try { url = new URL(route, appBaseUrl).href; } catch (_) { url = appBaseUrl; }
  }
  if (!url) return;
  // about:blank first so the browser actually reloads even if the URL is identical.
  frame.src = "about:blank";
  setTimeout(() => { frame.src = url; }, 50);
}

// Poll /api/app/status until the web port is listening, then refresh the iframe.
async function waitForAppThenReload(statusEl, { tries = 40, intervalMs = 1000, logPath = "" } = {}) {
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, intervalMs));
    let up = false;
    try {
      const res = await fetch(projectApiUrl("/api/app/status"));
      up = (await res.json()).up;
    } catch (_) { /* keep polling */ }
    if (up) {
      setAppStatus("loading", "App is back - reloading...");
      // Give the dev server a moment to finish its first build, then reload.
      setTimeout(reloadAppFrame, 800);
      return;
    }
    setAppStatus("loading", `Waiting for the app to come back... (${i + 1}s)${logPath ? ` Log: ${logPath}` : ""}`);
  }
  setAppStatus("failed", `App did not come back - click Refresh to retry.${logPath ? ` Check log: ${logPath}` : ""}`);
}

// Bridge: receive annotation targets from the embedded app. Instead of a
// prompt, open the SAME right-panel annotation editor used for docs — the note
// is saved (with pagePath "app:<route>") and rendered in the same list/markers.
window.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "mde-app-ready") {
    appBridgeReady = true;
    appCurrentRoute = appIframePagePath(data.pagePath || "/");
    const status = document.getElementById("appStatus");
    setAppStatus("loaded", "App connected — click Annotate, then click an element.");
    // The iframe (re)loaded a route: the current page is that route (announced, so per-page
    // panels such as annotations redraw).
    currentPage.setEmbedded(APP_VIEW, embeddedPagePath(appCurrentRoute));
    return;
  }
  if (data.type === "mde-annotate-positions") {
    if (data.pagePath) {
      appCurrentRoute = appIframePagePath(data.pagePath);
      currentPage.setEmbedded(APP_VIEW, embeddedPagePath(appCurrentRoute), { announce: false });
    }
    events.emit(WorkbenchEvent.EmbeddedPositions, { positions: Array.isArray(data.positions) ? data.positions : [] });
    return;
  }
  if (data.type !== "mde-annotation") return;
  if (!data.target) return;
  // The element belongs to the app page, not the Workbench's "app" view path.
  appCurrentRoute = appIframePagePath(data.pagePath || appCurrentRoute || "/");
  currentPage.setEmbedded(APP_VIEW, embeddedPagePath(appCurrentRoute), { announce: false });
  events.emit(WorkbenchEvent.EmbeddedAnnotateRequested, { pagePath: embeddedPagePath(appCurrentRoute), target: data.target });
  const status = document.getElementById("appStatus");
  setAppStatus(null, `Add a note for <${data.target.tagName}> → see the right panel.`);
});

export { hideAppHost, loadApp };
