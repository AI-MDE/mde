// Tiny DOM/escaping primitives shared across every view module — extracted from app.js's
// top-level escapeHtml/el functions. See api-client.js's header comment for why this is a real
// ES module dynamically imported rather than a classic-script global.

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  }[ch]));
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const child of children) node.appendChild(child);
  return node;
}

// Generic ISO-timestamp -> locale string formatter, used by the Details panel
// (components/file-details.js), current-releases-view.js, review.js and work-tree.js — small and
// pure enough to share directly rather than inject as a per-module dependency.
export function formatIsoDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch (_) {
    return value;
  }
}
