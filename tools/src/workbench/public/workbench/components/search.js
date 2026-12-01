// Header search box (GET /api/search) — extracted from app.js. initSearch() wires the input,
// scope select and outside-click close; app.js calls it once from init(). Results are names
// (files, entities, use cases) and, with content search on, files whose text holds the query.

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
  const answer = await getJson(`/api/search?q=${encodeURIComponent(q)}&scope=${encodeURIComponent(scope)}`);
  // { results, indexing, contentSearch }; an older server answered with the rows alone.
  const rows = Array.isArray(answer) ? answer : answer.results || [];
  const indexing = !Array.isArray(answer) && answer.indexing && q.trim().length >= MIN_CONTENT_QUERY;
  box.innerHTML = "";
  if (!rows.length) {
    box.innerHTML = `<div class="result"><em>No matches in scope: ${escapeHtml(scope)}</em></div>`;
  }
  for (const row of rows) {
    const div = el("div", { class: "result" });
    const link = el("a", { href: "#" });
    // A content hit: the file and line, and the line with the match in bold.
    link.innerHTML = row.type === "content"
      ? `<strong>${escapeHtml(row.label)}<span class="search-line">:${row.line}</span></strong><small class="search-snippet">${highlight(row.snippet, q.trim())}</small><small>${escapeHtml(row.file)}</small>`
      : `<strong>${escapeHtml(row.label || row.id)}</strong><small>${escapeHtml(row.type)} · ${escapeHtml(row.file || "")}</small>`;
    link.addEventListener("click", (e) => {
      e.preventDefault();
      // A content hit opens its file with the match marked and scrolled to (services/document-find.js).
      if (row.type === "content") loadFile(row.file, { find: { text: q.trim(), line: row.line, snippet: row.snippet } });
      else if (row.type === "file") loadFile(row.file);
      else loadObject(row.id);
      box.classList.remove("open");
    });
    div.appendChild(link);
    box.appendChild(div);
  }
  if (indexing) box.insertAdjacentHTML("beforeend", `<div class="result"><em>Content search is still indexing; some matches may be missing.</em></div>`);
  box.classList.add("open");
}

// The server searches file contents for queries this long or longer (ContentSearch.ts).
const MIN_CONTENT_QUERY = 3;

// The snippet escaped, with each case-insensitive occurrence of the query in bold.
function highlight(snippet, query) {
  if (!query) return escapeHtml(snippet);
  const lower = snippet.toLowerCase();
  const needle = query.toLowerCase();
  let out = "", from = 0;
  for (let at = lower.indexOf(needle); at >= 0; at = lower.indexOf(needle, at + needle.length)) {
    out += `${escapeHtml(snippet.slice(from, at))}<b>${escapeHtml(snippet.slice(at, at + needle.length))}</b>`;
    from = at + needle.length;
  }
  return out + escapeHtml(snippet.slice(from));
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
