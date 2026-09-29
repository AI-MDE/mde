// Header search box (GET /api/search) — extracted from app.js. initSearch() wires the input,
// scope select and outside-click close; app.js calls it once from init().

import { getJson } from "../services/api-client.js";
import { escapeHtml, el } from "../services/dom.js";

let loadFile = async () => {};
let loadObject = async () => {};

export function init(deps) {
  ({ loadFile, loadObject } = deps);
}

async function search(q) {
  const box = document.getElementById("searchResults");
  if (!q.trim()) {
    box.innerHTML = "";
    box.classList.remove("open");
    return;
  }
  const scopeSelect = document.getElementById("searchScope");
  const scope = scopeSelect ? scopeSelect.value : "all";
  const rows = await getJson(`/api/search?q=${encodeURIComponent(q)}&scope=${encodeURIComponent(scope)}`);
  box.innerHTML = "";
  if (!rows.length) {
    box.innerHTML = `<div class="result"><em>No matches in scope: ${escapeHtml(scope)}</em></div>`;
    box.classList.add("open");
    return;
  }
  for (const row of rows) {
    const div = el("div", { class: "result" });
    const link = el("a", { href: "#" });
    link.innerHTML = `<strong>${escapeHtml(row.label || row.id)}</strong><small>${escapeHtml(row.type)} · ${escapeHtml(row.file || "")}</small>`;
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (row.type === "file") loadFile(row.file);
      else loadObject(row.id);
      box.classList.remove("open");
    });
    div.appendChild(link);
    box.appendChild(div);
  }
  box.classList.add("open");
}

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function initSearch() {
  const searchBoxEl = document.getElementById("searchBox");
  if (searchBoxEl) {
    searchBoxEl.addEventListener("input", debounce((e) => {
      search(e.target.value);
    }, 200));
    searchBoxEl.addEventListener("focus", () => {
      if (searchBoxEl.value.trim()) {
        document.getElementById("searchResults").classList.add("open");
      }
    });
  }

  const searchScopeEl = document.getElementById("searchScope");
  if (searchScopeEl) {
    searchScopeEl.addEventListener("change", () => {
      const q = (searchBoxEl && searchBoxEl.value) || "";
      if (q.trim()) search(q);
    });
  }

  // Close the search results dropdown when clicking outside the header search area.
  document.addEventListener("click", (e) => {
    const wrap = document.querySelector(".header-search");
    const box = document.getElementById("searchResults");
    if (!wrap || !box) return;
    if (!wrap.contains(e.target)) box.classList.remove("open");
  });
}

export { initSearch };
