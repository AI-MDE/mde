// annotation-core.mjs — dynamically imported by initAnnotations() in app.js
// (`await import("/annotation-core.mjs")`). This file never existed anywhere in the retired
// Python Workbench either (confirmed by search across the whole repo before writing this),
// so the annotations feature has been silently disabled since this Workbench was scaffolded —
// this is a real implementation of the five functions app.js actually calls
// (createAnnotationApi, cssEscape, describeTarget, resolveTarget, contextSummary), not a stub.

// Thin REST client over GET/POST/PUT DELETE /api/annotations (see routes.js). `baseUrl` may
// already carry a "?destination=" query string (see buildAnnotationApi() in app.js) — remove()
// appends the id as a path segment under the un-queried base, matching routes.js's
// "/api/annotations/<id>" DELETE route.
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
    remove: (id) => request("DELETE", `${basePath}/${encodeURIComponent(id)}`),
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

// Short human-readable line describing where an annotation is anchored — shown in the editor
// while composing/reviewing a note. Falls back to the saved snapshot text (target.text) when
// the live element can no longer be found (content changed since the annotation was made).
export function contextSummary(target, liveTarget, mainEl) {
  if (liveTarget instanceof Element) {
    const text = (liveTarget.textContent || "").trim().slice(0, 140);
    return text || `<${liveTarget.tagName.toLowerCase()}>`;
  }
  if (target && target.text) return `${target.text} (element not found on current page)`;
  return "Element not found on current page.";
}
