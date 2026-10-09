// Header project switcher: shows the current folder and drops down the registered projects plus
// "Open folder…" / "New folder…". Uses the same picker endpoints as the standalone /picker page
// (GET /picker/projects, POST /picker/open, /new?folder=), which are reachable from a resolved
// project too. A browser can't choose an absolute folder path, so both actions take a typed path.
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
  let projects = [], canOpen = true, canCreate = true;
  try {
    const data = await (await fetch("/picker/projects")).json();
    projects = data.projects || [];
    canOpen = data.canOpen !== false;
    canCreate = data.canCreate !== false;
  } catch { /* list stays empty */ }
  const here = normalize(currentRoot());
  menu.innerHTML = `
    <div class="project-switcher-list">${projects.length
      ? projects.map((p) => `<a class="project-switcher-item${normalize(p.path) === here ? " current" : ""}" href="${escapeHtml(folderUrl(p.path))}" title="${escapeHtml(p.path)}">
          <span class="project-switcher-name">${escapeHtml(p.name)}</span><span class="project-switcher-path">${escapeHtml(p.path)}</span></a>`).join("")
      : `<div class="project-switcher-empty">${canOpen ? "No registered projects yet." : "No projects here."}</div>`}</div>
    ${canOpen || canCreate ? `<div class="project-switcher-actions">
      ${canOpen ? '<button type="button" data-switcher-action="open">Open folder…</button>' : ""}
      ${canCreate ? '<button type="button" data-switcher-action="new">New folder…</button>' : ""}
    </div>
    <form class="project-switcher-form" hidden>
      <input type="text" placeholder="Absolute folder path" aria-label="Folder path">
      <button type="submit">Go</button>
      <div class="project-switcher-error" hidden></div>
    </form>` : ""}`;
  const form = menu.querySelector("form");
  if (!form) return;
  const input = form.querySelector("input");
  const error = form.querySelector(".project-switcher-error");
  let mode = "open";
  menu.querySelectorAll("[data-switcher-action]").forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.switcherAction;
    input.placeholder = mode === "open" ? "Path of an existing project folder" : "Path of a new or empty folder";
    error.hidden = true;
    form.hidden = false;
    input.focus();
  }));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    if (mode === "new") { window.location.href = `/new?folder=${encodeURIComponent(value)}`; return; }
    try {
      const res = await fetch("/picker/open", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: value }) });
      const data = await res.json();
      if (!res.ok) { error.textContent = data.error || "Could not open that path."; error.hidden = false; return; }
      window.location.href = folderUrl(data.project.path);
    } catch {
      error.textContent = "Could not reach the server.";
      error.hidden = false;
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
