// annotation-core.mjs — imported by families/annotations/annotations.js's initAnnotations(): the annotations
// REST client and how a clicked element is described and found again.

// Thin REST client over /api/annotations (see src/families/annotations/AnnotationRoutes.ts). `baseUrl` carries the
// project (?folder=, see families/annotations/annotations.js's buildAnnotationApi) and any ?destination=; every
// request keeps that query, the per-annotation ones (/api/annotations/<id>) included, so an
// annotation is always read and written in its own project.
export function createAnnotationApi(baseUrl) {
  const url = new URL(baseUrl, location.origin);
  const basePath = url.pathname; // "/api/annotations", independent of the ?destination= query
  async function request(method, path, data) {
    const res = await fetch(path, {
      method,
      headers: data !== undefined ? { "content-type": "application/json" } : undefined,
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res.status === 204 ? null : res.json();
  }
  return {
    fetchDocument: () => request("GET", url.pathname + url.search),
    create: (annotation) => request("POST", url.pathname + url.search, annotation),
    replaceDocument: (doc) => request("PUT", url.pathname + url.search, doc),
    update: (id, patch) => request("PATCH", `${basePath}/${encodeURIComponent(id)}${url.search}`, patch),
    remove: (id) => request("DELETE", `${basePath}/${encodeURIComponent(id)}${url.search}`),
  };
}

export function cssEscape(value) {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, (c) => "\\" + c);
}

// Builds a short, stable path from `root` (or document.body) down to `element`, using each
// step's tag name plus an nth-of-type index — good enough to re-locate the same element in the
// same rendered document later (resolveTarget below), without needing ids/classes the target
// markup may not have. Not resilient to the underlying content changing shape (a different
// document render can shift the tree), which is inherent to selector-based anchoring, not a bug
// specific to this implementation.
export function describeTarget(element, root = null) {
  if (!(element instanceof Element)) return null;
  const scopeRoot = root instanceof Element ? root : document.body;
  const parts = [];
  let node = element;
  while (node && node !== scopeRoot && node.parentElement) {
    const parent = node.parentElement;
    const siblings = [...parent.children].filter((c) => c.tagName === node.tagName);
    const index = siblings.indexOf(node) + 1;
    parts.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${index})`);
    node = parent;
  }
  const selector = parts.join(" > ");
  return {
    selector,
    text: (element.textContent || "").trim().slice(0, 140),
    tag: element.tagName.toLowerCase(),
  };
}

// Reverses describeTarget(): re-selects the element by the same selector, scoped under the
// current #doc article (app.js always resolves within the currently-rendered document, not an
// arbitrary root, so `doc` here is a convenience default rather than a real second scope).
export function resolveTarget(target, doc = document) {
  if (!target || !target.selector) return null;
  const scope = doc.querySelector("#doc") || doc.body || doc;
  try { return scope.querySelector(target.selector); }
  catch { return null; }
}

// ---- Text markup: suggested changes to a page's text, kept as annotations -------------------
// A reader selects text and proposes deleting it, replacing it, or inserting after it (or just
// comments on it). The file is never changed: the change is an annotation whose target is the
// text's block (describeTarget) plus `markup` — the quoted text and a little context before and
// after it, to find it again when the page is rendered — and the page shows it as markup:
// deleted text struck through, new text underlined.

const MARKUP_BLOCK = "p,li,td,th,h1,h2,h3,h4,h5,h6,pre,blockquote,dd,dt,figcaption,summary";
const CONTEXT = 32;

// The block's own text, as rendered: text nodes in order, skipping text the markup itself
// inserted (so offsets always count the original text).
function blockTextNodes(block) {
  const nodes = [];
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest(".mk-ins") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
  return nodes;
}

function offsetIn(nodes, container, offset) {
  let total = 0;
  for (const n of nodes) {
    if (n === container) return total + offset;
    total += n.data.length;
  }
  return -1;
}

function pointAt(nodes, offset) {
  let total = 0;
  for (const n of nodes) {
    if (offset <= total + n.data.length) return { node: n, offset: offset - total };
    total += n.data.length;
  }
  const last = nodes[nodes.length - 1];
  return last ? { node: last, offset: last.data.length } : null;
}

// A selection inside the rendered document, described as a markup target; null when it isn't
// inside one block of text (a selection across paragraphs is not one change).
export function describeTextSelection(range, root = null) {
  if (!range || range.collapsed) return null;
  const start = range.startContainer.nodeType === Node.TEXT_NODE ? range.startContainer.parentElement : range.startContainer;
  const block = start?.closest?.(MARKUP_BLOCK);
  if (!block || !block.contains(range.endContainer) || block.closest("[data-annotations-ui]")) return null;
  const nodes = blockTextNodes(block);
  const text = nodes.map((n) => n.data).join("");
  const from = offsetIn(nodes, range.startContainer, range.startOffset);
  const to = offsetIn(nodes, range.endContainer, range.endOffset);
  if (from < 0 || to <= from) return null;
  const quote = text.slice(from, to);
  if (!quote.trim()) return null;
  const target = describeTarget(block, root);
  return { ...target, markup: { quote, prefix: text.slice(Math.max(0, from - CONTEXT), from), suffix: text.slice(to, to + CONTEXT) } };
}

// Where the quoted text is in the block: of every occurrence, the one whose surroundings best
// match the context saved with it.
function locate(text, markup) {
  const { quote, prefix = "", suffix = "" } = markup;
  let best = -1, bestScore = -1;
  for (let at = text.indexOf(quote); at >= 0; at = text.indexOf(quote, at + 1)) {
    let score = 0;
    const before = text.slice(0, at), after = text.slice(at + quote.length);
    while (score < prefix.length && before[before.length - 1 - score] === prefix[prefix.length - 1 - score]) score++;
    let s = 0;
    while (s < suffix.length && after[s] === suffix[s]) s++;
    if (score + s > bestScore) { best = at; bestScore = score + s; }
  }
  return best;
}

const markupLabel = { delete: "Delete", replace: "Replace", insert: "Insert after", comment: "Comment" };

// Draws each annotation's markup on the page. Returns how many it could place; one whose text is
// no longer on the page is left out (its annotation still lists it).
export function applyMarkups(items, doc = document) {
  const scope = doc.querySelector("#doc") || doc.body;
  let placed = 0;
  for (const item of items) {
    const markup = item.target?.markup;
    const block = markup?.quote && resolveTarget(item.target, doc);
    if (!block || !scope.contains(block)) continue;
    const nodes = blockTextNodes(block);
    const at = locate(nodes.map((n) => n.data).join(""), markup);
    if (at < 0) continue;
    const a = pointAt(nodes, at), b = pointAt(nodes, at + markup.quote.length);
    if (!a || !b) continue;
    // Text another suggestion already marks is left to that one (its annotation still lists this).
    const span = nodes.slice(nodes.indexOf(a.node), nodes.indexOf(b.node) + 1);
    if (span.some((n) => n.parentElement?.closest("[data-markup-id]"))) continue;
    const kind = markup.kind || "comment";
    const tag = (name, cls) => {
      const el = doc.createElement(name);
      el.className = cls;
      el.dataset.markupId = item.id || "";
      el.dataset.annotationsUi = "true";
      el.title = item.note || markupLabel[kind] || "Suggestion";
      return el;
    };
    // Each piece of the quoted text is wrapped where it is, never moved: a quote across <b> or
    // <a> leaves those elements whole, and clearing puts the page back exactly as it was.
    let last = null;
    if (kind === "delete" || kind === "replace" || kind === "comment") {
      const startIndex = nodes.indexOf(a.node), endIndex = nodes.indexOf(b.node);
      for (let i = startIndex; i <= endIndex; i++) {
        let piece = nodes[i];
        const from = i === startIndex ? a.offset : 0;
        const to = i === endIndex ? b.offset : piece.data.length;
        if (to <= from) continue;
        if (to < piece.data.length) piece.splitText(to);
        if (from > 0) piece = piece.splitText(from);
        const wrap = tag(kind === "comment" ? "mark" : "del", kind === "comment" ? "mk-comment" : "mk-del");
        piece.parentNode.insertBefore(wrap, piece);
        wrap.appendChild(piece);
        last = wrap;
      }
    }
    if ((kind === "replace" || kind === "insert") && markup.text) {
      const ins = tag("ins", "mk-ins");
      ins.textContent = markup.text;
      if (last) last.after(ins);
      else {
        const after = b.offset < b.node.data.length ? b.node.splitText(b.offset) : null;
        b.node.parentNode.insertBefore(ins, after || b.node.nextSibling);
      }
    }
    placed++;
  }
  return placed;
}

// Removes every drawn markup, putting the page's own text back as it was rendered.
export function clearMarkups(doc = document) {
  const scope = doc.querySelector("#doc") || doc.body;
  const parents = new Set();
  scope.querySelectorAll("[data-markup-id]").forEach((el) => {
    parents.add(el.parentNode);
    if (el.classList.contains("mk-ins")) el.remove();
    else el.replaceWith(...el.childNodes);
  });
  parents.forEach((p) => p?.normalize?.());
}

// The note a markup gets when the reader writes none: what the change is.
export function describeMarkup(markup) {
  const q = (s) => `“${String(s || "").slice(0, 80)}”`;
  switch (markup?.kind) {
    case "delete": return `Delete ${q(markup.quote)}`;
    case "replace": return `Replace ${q(markup.quote)} with ${q(markup.text)}`;
    case "insert": return `Insert ${q(markup.text)} after ${q(markup.quote)}`;
    default: return `Comment on ${q(markup?.quote)}`;
  }
}

// ---- Suggest mode: editing the page in place becomes markup ---------------------------------
// The reader edits a block's text directly; when done, the block's old and new text are compared
// word by word, and each change becomes one markup: a replace, a delete, or an insert after the
// word before it. The file is never changed.

const tokens = (s) => s.split(/(\s+)/).filter((t) => t !== "");

// The changes between two texts, as [{ start, end, text }]: old text [start, end) becomes `text`.
export function textChanges(oldText, newText) {
  const a = tokens(oldText), b = tokens(newText);
  if (a.length * b.length > 4_000_000) return [{ start: 0, end: oldText.length, text: newText }]; // too long to compare word by word
  // Longest common subsequence of the words, then walk it into runs of changes.
  const m = a.length, n = b.length;
  const lcs = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const changes = [];
  let i = 0, j = 0, offset = 0, open = null;
  const close = () => { if (open) { changes.push(open); open = null; } };
  while (i < m || j < n) {
    if (i < m && j < n && a[i] === b[j]) { close(); offset += a[i].length; i++; j++; continue; }
    open ??= { start: offset, end: offset, text: "" };
    if (j < n && (i >= m || lcs[i][j + 1] >= lcs[i + 1][j])) { open.text += b[j]; j++; }
    else { offset += a[i].length; open.end = offset; i++; }
  }
  close();
  return changes;
}

// The markups for a block whose text went from oldText to newText (see describeTextSelection for a
// markup's shape). An insertion is anchored on the word before it ("insert after"), or, at the very
// start, folded into a replace of the first word.
export function markupsForEdit(oldText, newText) {
  const out = [];
  const context = (s, e) => ({ prefix: oldText.slice(Math.max(0, s - CONTEXT), s), suffix: oldText.slice(e, e + CONTEXT) });
  for (const c of textChanges(oldText, newText)) {
    if (c.end > c.start) {
      const quote = oldText.slice(c.start, c.end);
      if (!quote.trim() && !c.text.trim()) continue; // only spacing changed
      out.push({ quote, ...context(c.start, c.end), kind: c.text ? "replace" : "delete", text: c.text });
      continue;
    }
    if (!c.text.trim()) continue;
    const before = oldText.slice(0, c.start);
    const word = before.match(/(\S+)(\s*)$/);
    if (word) {
      const s = c.start - word[0].length, e = s + word[1].length;
      out.push({ quote: word[1], ...context(s, e), kind: "insert", text: word[2] ? `${word[2]}${c.text.trimEnd()}` : c.text });
    } else {
      const next = oldText.slice(c.start).match(/^\s*(\S+)/);
      if (!next) continue;
      const s = c.start + next[0].length - next[1].length, e = s + next[1].length;
      out.push({ quote: next[1], ...context(s, e), kind: "replace", text: `${c.text}${next[1]}` });
    }
  }
  return out;
}

// The blocks of the document that can be edited in Suggest mode, each with its target and text.
export function editableBlocks(doc = document, root = null) {
  const scope = doc.querySelector("#doc");
  if (!scope) return [];
  return [...scope.querySelectorAll(MARKUP_BLOCK)]
    .filter((block) => !block.closest("[data-annotations-ui]") && !block.querySelector(MARKUP_BLOCK))
    .map((block) => ({ block, target: describeTarget(block, root), text: blockTextNodes(block).map((n) => n.data).join("") }));
}

// A block's text as it is now (in Suggest mode, as the reader edited it).
export function blockText(block) {
  return blockTextNodes(block).map((n) => n.data).join("");
}
