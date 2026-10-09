// Picker page client: lists registered projects (GET /picker/projects) and lets the person open
// one by path (POST /picker/open) when it isn't listed yet. Opening either way ends the same way:
// navigate to "/?folder=<id>", letting the server's normal per-request project resolution
// (request-project.ts) pick it up and set the project cookie for every subsequent request.
async function loadProjects() {
  const list = document.getElementById("project-list");
  try {
    const res = await fetch("/picker/projects");
    const data = await res.json();
    const projects = data.projects || [];
    // A read-only Workbench opens nothing by path and creates nothing: it lists what it serves.
    if (data.canOpen === false) document.getElementById("open-section").hidden = true;
    if (data.canCreate === false) document.getElementById("new-section").hidden = true;
    if (data.canOpen === false) document.querySelector(".lede").textContent = "Choose a project to open.";
    if (!projects.length) {
      list.innerHTML = data.canOpen === false ? '<li class="empty">No projects here.</li>' : '<li class="empty">No projects yet — open one by path below.</li>';
      return;
    }
    list.innerHTML = "";
    for (const project of projects) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `/?folder=${encodeURI(project.path.replace(/\\/g, "/").replace(/\/mde\.json$/, "")).replace(/#/g, "%23").replace(/&/g, "%26")}`;
      a.innerHTML = `<span class="name">${escapeHtml(project.name)}</span><span class="path">${escapeHtml(project.path)}</span>`;
      li.appendChild(a);
      list.appendChild(li);
    }
  } catch (err) {
    list.innerHTML = '<li class="empty">Could not load projects.</li>';
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

document.getElementById("open-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = document.getElementById("open-path");
  const errorEl = document.getElementById("open-error");
  errorEl.hidden = true;
  const path = input.value.trim();
  if (!path) return;
  try {
    const res = await fetch("/picker/open", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path }),
    });
    const data = await res.json();
    if (!res.ok) { errorEl.textContent = data.error || "Could not open that path."; errorEl.hidden = false; return; }
    window.location.href = `/?folder=${encodeURIComponent(data.project.path.replace(/\\/g, "/").replace(/\/mde\.json$/, ""))}`;
  } catch (err) {
    errorEl.textContent = "Could not reach the server.";
    errorEl.hidden = false;
  }
});

loadProjects();

document.getElementById("new-form").addEventListener("submit", event => {
  event.preventDefault();
  const folder = document.getElementById("new-path").value.trim();
  if (folder) window.location.href = `/new?folder=${encodeURIComponent(folder)}`;
});
