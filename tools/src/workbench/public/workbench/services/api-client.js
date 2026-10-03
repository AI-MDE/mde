// Shared network/DOM primitives every view module depends on — extracted from app.js's
// top-level functions of the same names. A real ES module (export/import), loaded via dynamic
// import() from app.js/guide.js's classic-script scope (the same pattern annotation-core.mjs
// already proved works here, with no build step and no <script type="module">) — necessary
// because app.js and guide.js are loaded as classic scripts sharing one global scope, and
// guide.js's own header comment already documents relying on app.js's copies of these
// (getJson/projectApiUrl/escapeHtml/currentUserRequestHeaders); this module is the explicit
// contract that relationship needed instead of implicit script-scope sharing.

// x-actor/x-role headers, from a client-picked "current user" (see current-user.js) — every
// data operation is role-gated server-side (see AGENTS.md's authorization rules), so every
// request below sends whatever is currently saved, or nothing if unset.
const CURRENT_USER_KEY = "mde-workbench:current-user";

export function loadCurrentUser() {
  try { return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || "{}"); }
  catch { return { name: "", role: "" }; }
}

export function saveCurrentUser(user) {
  try { localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user)); } catch { /* ignore */ }
}

export function currentUserRequestHeaders() {
  const user = loadCurrentUser(), headers = {};
  if (user.name) headers["x-actor"] = user.name;
  if (user.role) headers["x-role"] = user.role;
  // Development only: the runtime skips its role checks for these requests (see the profile popover).
  if (user.bypassAuthorization) headers["x-mde-bypass-authorization"] = "1";
  return headers;
}

export function currentProjectRootParam() {
  return document.body ? String(document.body.dataset.projectRoot || "").trim() : "";
}

export function projectApiUrl(url) {
  const projectRoot = currentProjectRootParam();
  if (!projectRoot) return url;
  const parsed = new URL(url, window.location.origin);
  if (parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/") && !parsed.searchParams.has("folder")) {
    parsed.searchParams.set("folder", projectRoot);
  }
  return parsed.origin === window.location.origin
    ? `${parsed.pathname}${parsed.search}${parsed.hash}`
    : parsed.toString();
}

// Build a /raw/<relpath> URL (with the project folder token) for a project-relative file such
// as a page screenshot.
export function projectRawUrl(relPath) {
  const rel = String(relPath || "").replace(/^\/+/, "");
  const encoded = rel.split("/").map(encodeURIComponent).join("/");
  const root = currentProjectRootParam();
  const q = root ? `?folder=${encodeURIComponent(root)}` : "";
  return `/raw/${encoded}${q}`;
}

export async function getJson(url, options) {
  // no-store: the workbench is a live view; never serve a cached API response (a refetch
  // after a file change must return the current body).
  const res = await fetch(projectApiUrl(url), { cache: "no-store", ...(options || {}), headers: { ...currentUserRequestHeaders(), ...(options?.headers || {}) } });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function putJson(url, body) {
  const res = await fetch(projectApiUrl(url), {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...currentUserRequestHeaders() },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function postJson(url, body) {
  const res = await fetch(projectApiUrl(url), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...currentUserRequestHeaders() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || (await res.text().catch(() => res.statusText)));
  return data;
}

export async function patchJson(url, body) {
  const res = await fetch(projectApiUrl(url), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...currentUserRequestHeaders() },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.status === 204 ? null : res.json();
}

export async function deleteJson(url) {
  const res = await fetch(projectApiUrl(url), { method: "DELETE", headers: currentUserRequestHeaders() });
  if (!res.ok) throw new Error(await res.text());
  return res.status === 204 ? null : res.json();
}
