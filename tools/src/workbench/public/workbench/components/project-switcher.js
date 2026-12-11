// Header project switcher: shows the current folder and drops down the registered projects plus
// "Open folder…" / "New folder…". Uses the same picker endpoints as the standalone /picker page
// (GET /picker/projects, POST /picker/open, /new?folder=), which are reachable from a resolved
// project too. A browser can't choose an absolute folder path, so both take a path, typed or found by browsing the
// folders below the field (GET /picker/folders: one folder's subfolders, MDE projects marked ◆; a click goes into one).
// "From GitHub…" takes owner/repo or a github.com URL (POST /picker/github makes or refreshes a
// shallow, read-only clone first, see src/services/GitHubWorkspace.ts); offered only when the
// server says it can clone (canClone).
// A read-only Workbench (the site preset) offers neither: with an access root, it lists only the
// project folders under it.
import { escapeHtml } from "../services/dom.js";

const button = document.getElementById("projectSwitcherBtn");
const menu = document.getElementById("projectSwitcherMenu");

const normalize = (p) => String(p || "").replace(/\\/g, "/").replace(/\/mde\.json$/, "").replace(/\/+$/, "").toLowerCase();
const folderUrl = (p) => `/?folder=${encodeURIComponent(String(p).replace(/\\/g, "/").replace(/\/mde\.json$/, ""))}`;

function currentRoot() {
  return String(document.body.dataset.projectRoot || "");
}

function currentName() {
  const parts = currentRoot().replace(/\\/g, "/").replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] || "Select folder";
}

function close() {
  if (!menu || !button) return;
  menu.hidden = true;
  button.setAttribute("aria-expanded", "false");
}

async function renderMenu() {
  let projects = [], canOpen = true, canCreate = true, canClone = false;
  try {
    const data = await (await fetch("/picker/projects")).json();
    projects = data.projects || [];
    canOpen = data.canOpen !== false;
    canCreate = data.canCreate !== false;
    canClone = data.canClone === true;
  } catch { /* list stays empty */ }
  const here = normalize(currentRoot());
  menu.innerHTML = `
    <div class="project-switcher-list">${projects.length
      ? projects.map((p) => `<a class="project-switcher-item${normalize(p.path) === here ? " current" : ""}" href="${escapeHtml(folderUrl(p.path))}" title="${escapeHtml(p.path)}">
          <span class="project-switcher-name">${escapeHtml(p.name)}</span><span class="project-switcher-path">${escapeHtml(p.path)}</span></a>`).join("")
      : `<div class="project-switcher-empty">${canOpen ? "No registered projects yet." : "No projects here."}</div>`}</div>
    ${canOpen || canCreate || canClone ? `<div class="project-switcher-actions">
      ${canOpen ? '<button type="button" data-switcher-action="open">Open folder…</button>' : ""}
      ${canClone ? '<button type="button" data-switcher-action="github">From GitHub…</button>' : ""}
      ${canCreate ? '<button type="button" data-switcher-action="new">New folder…</button>' : ""}
    </div>
    <form class="project-switcher-form" hidden>
      <input type="text" placeholder="Absolute folder path" aria-label="Folder path">
      <button type="submit">Go</button>
      <div class="project-switcher-error" hidden></div>
      <div class="project-switcher-browse" hidden></div>
    </form>` : ""}`;
  const form = menu.querySelector("form");
  if (!form) return;
  const input = form.querySelector("input");
  const error = form.querySelector(".project-switcher-error");
  const submit = form.querySelector("button[type=submit]");
  const placeholders = {
    open: "Path of an existing project folder",
    new: "Path of a new or empty folder",
    github: "owner/repo or a github.com URL (opens read-only)",
  };
  let mode = "open";
  const browse = form.querySelector(".project-switcher-browse");
  // The folders, one level at a time: the path above, the way up, the drives, and the subfolders (projects marked).
  async function showFolders(folder) {
    const query = folder ? `path=${encodeURIComponent(folder)}` : `near=${encodeURIComponent(currentRoot())}`;
    let data;
    try {
      const res = await fetch(`/picker/folders?${query}`);
      data = await res.json();
      if (!res.ok) { error.textContent = data.error || "Could not list that folder."; error.hidden = false; return; }
    } catch { error.textContent = "Could not reach the server."; error.hidden = false; return; }
    error.hidden = true;
    input.value = data.path;
    browse.innerHTML = `
      <div class="project-switcher-here" title="${escapeHtml(data.path)}">${data.project ? "◆ " : ""}${escapeHtml(data.path)}</div>
      ${data.roots.length ? `<div class="project-switcher-roots">${data.roots.map((r) => `<button type="button" class="quiet" data-folder="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join("")}</div>` : ""}
      <ul class="project-switcher-folders">
        ${data.parent ? `<li><button type="button" data-folder="${escapeHtml(data.parent)}" title="Up to ${escapeHtml(data.parent)}">⬑ ..</button></li>` : ""}
        ${data.folders.map((f) => `<li><button type="button" data-folder="${escapeHtml(f.path)}" title="${escapeHtml(f.path)}${f.project ? " (an MDE project)" : ""}">${f.project ? "◆" : "📁"} ${escapeHtml(f.name)}</button></li>`).join("")}
        ${data.folders.length ? "" : '<li class="project-switcher-empty">No folders here.</li>'}
      </ul>`;
    browse.hidden = false;
  }
  browse.addEventListener("click", (event) => {
    const target = event.target.closest("[data-folder]");
    if (target) showFolders(target.dataset.folder);
  });
  menu.querySelectorAll("[data-switcher-action]").forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.switcherAction;
    input.placeholder = placeholders[mode];
    error.hidden = true;
    form.hidden = false;
    browse.hidden = true;
    if (mode === "open" || mode === "new") showFolders(null);
    input.focus();
  }));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    if (mode === "new") { window.location.href = `/new?folder=${encodeURIComponent(value)}`; return; }
    // Open folder: /picker/open; From GitHub: /picker/github clones it (or finds the clone) first.
    const [endpoint, payload] = mode === "github" ? ["/picker/github", { repository: value }] : ["/picker/open", { path: value }];
    submit.disabled = true;
    if (mode === "github") submit.textContent = "Fetching…";
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) { error.textContent = data.error || "Could not open that."; error.hidden = false; return; }
      if (data.warning && !window.confirm(`${data.warning}\n\nOpen it anyway?`)) return;
      window.location.href = folderUrl(data.project.path);
    } catch {
      error.textContent = "Could not reach the server.";
      error.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = "Go";
    }
  });
}

if (button && menu) {
  button.querySelector(".project-switcher-label").textContent = currentName();
  button.title = currentRoot() || "Choose a folder";
  button.addEventListener("click", async (event) => {
    event.stopPropagation();
    if (!menu.hidden) { close(); return; }
    await renderMenu();
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
  });
  menu.addEventListener("click", (event) => event.stopPropagation());
  document.addEventListener("click", close);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
}
