// Interactive SVG: a diagram whose items link to the specs they show (a review illustration).
// As an <img> its links are dead, so a linked SVG is inlined into the page instead — through an
// allow-list, like markdown.js's sanitizeHtml: known elements with known attributes, re-emitted
// from scratch. No script, event handler, foreignObject, or external reference survives. Its ids
// are prefixed and its <style> scoped to its own root, so neither leaks into the Workbench page.
// A link may only be a relative path (another spec) or "#id" (inside the SVG); the doc viewer
// turns relative links into in-app navigation (doc-viewer.js bindMarkdownRelativeLinks).
import { createHash } from "node:crypto";

const ELEMENTS = new Set(["svg", "g", "defs", "marker", "symbol", "use", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan", "title", "desc", "a", "style", "lineargradient", "radialgradient", "stop", "clippath", "pattern"]);
const ATTRS = new Set(["id", "class", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "dx", "dy", "width", "height", "d", "points", "transform", "viewbox",
  "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "opacity",
  "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "letter-spacing", "textlength",
  "marker-start", "marker-mid", "marker-end", "refx", "refy", "markerwidth", "markerheight", "markerunits", "orient", "preserveaspectratio",
  "offset", "stop-color", "stop-opacity", "gradientunits", "clip-path", "visibility", "display", "style", "href", "xlink:href", "data-concept"]);
const VOID_OK = /\/\s*$/;
const unsafeValue = (v: string) => /javascript:|vbscript:|expression\s*\(|@import/i.test(v) || /url\(\s*['"]?(?!#)/i.test(v);
const escText = (t: string) => t.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (t: string) => t.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Whether an SVG has links worth inlining (otherwise an <img> shows it just as well). */
export function isLinkedSvg(svg: string): boolean {
  return /<a\s[^>]*\b(?:xlink:)?href\s*=/i.test(svg);
}

/** A stable prefix for one SVG's ids, so a re-render produces the same HTML. */
export function svgPrefix(key: string): string {
  return `svg-${createHash("sha1").update(key).digest("hex").slice(0, 8)}`;
}

// CSS from an SVG's <style>, scoped under its root: each rule's selectors get "#<prefix> " in
// front; @-rules and declarations with unsafe values are dropped.
function scopeCss(css: string, prefix: string, rename: (id: string) => string): string {
  const out: string[] = [];
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@[^{};]*;/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = m[1].trim();
    if (!selectors || selectors.includes("@") || /[<>]\s*\/?\s*style/i.test(selectors)) continue;
    const body = m[2].split(";").map((d) => d.trim()).filter((d) => d && !unsafeValue(d))
      .map((d) => d.replace(/url\(\s*#([\w-]+)\s*\)/g, (_, id) => `url(#${rename(id)})`)).join("; ");
    const scoped = selectors.split(",").map((s) => `#${prefix} ${s.trim().replace(/#([A-Za-z_][\w-]*)/g, (_, id) => `#${rename(id)}`)}`).join(", ");
    out.push(`${scoped} { ${body} }`);
  }
  return out.join("\n").replace(/</g, "");
}

/**
 * The SVG, sanitized for inlining. `prefix` names its root and prefixes its ids; `rewriteHref`
 * (optional) maps each relative link, e.g. from the SVG's folder to the embedding document's.
 */
export function sanitizeSvg(svg: string, prefix: string, rewriteHref: (href: string) => string = (h) => h): string {
  const source = String(svg ?? "").replace(/<\?[\s\S]*?\?>/g, "").replace(/<!DOCTYPE[\s\S]*?>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  const ids = new Set([...source.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));
  const rename = (id: string) => (ids.has(id) ? `${prefix}-${id}` : id);
  const out: string[] = [];
  let skip: { name: string; depth: number } | null = null;
  let inStyle = false, sawRoot = false;
  const token = /<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)|</g;
  for (const m of source.matchAll(token)) {
    const [, cdata, close, rawName, rest, text] = m;
    if (skip) {
      if (rawName && rawName.toLowerCase() === skip.name) {
        if (close) { if (--skip.depth === 0) skip = null; }
        else if (!VOID_OK.test(rest)) skip.depth++;
      }
      continue;
    }
    if (cdata !== undefined || text !== undefined) {
      const content = cdata ?? text ?? "";
      if (inStyle) out.push(scopeCss(content, prefix, rename));
      else if (cdata === undefined) out.push(escText(content));
      continue;
    }
    if (!rawName) continue;
    const name = rawName.toLowerCase();
    if (!ELEMENTS.has(name)) {
      if (!close && !VOID_OK.test(rest)) skip = { name, depth: 1 };
      continue;
    }
    if (close) { if (name === "style") inStyle = false; out.push(`</${rawName}>`); continue; }
    const selfClosing = VOID_OK.test(rest);
    const attrs: string[] = [];
    let viewBox = "", width = "", height = "";
    for (const a of rest.replace(/\/\s*$/, "").matchAll(/([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const attr = a[1], lower = attr.toLowerCase();
      let value = a[2] ?? a[3] ?? "";
      if (!ATTRS.has(lower) || unsafeValue(value)) continue;
      if (lower === "href" || lower === "xlink:href") {
        if (value.startsWith("#")) value = `#${rename(value.slice(1))}`;
        else if (/^[a-z][a-z0-9+.-]*:|^\/|^\\/i.test(value) || name !== "a") continue; // only an <a> may leave the SVG, and only to a relative path
        else value = rewriteHref(value);
        attrs.push(` href="${escAttr(value)}"`);
        continue;
      }
      if (lower === "id") value = rename(value);
      if (name === "svg" && !sawRoot) {
        if (lower === "id") continue;
        if (lower === "viewbox") viewBox = value;
        if (lower === "width") { width = value; continue; } // the page sizes the diagram
        if (lower === "height") { height = value; continue; }
      }
      value = value.replace(/url\(\s*#([\w-]+)\s*\)/g, (_, id) => `url(#${rename(id)})`);
      attrs.push(` ${attr}="${escAttr(value)}"`);
    }
    if (name === "svg" && !sawRoot) {
      sawRoot = true;
      attrs.unshift(` id="${prefix}"`);
      if (!viewBox && parseFloat(width) && parseFloat(height)) attrs.push(` viewBox="0 0 ${parseFloat(width)} ${parseFloat(height)}"`);
      attrs.push(' role="img"');
    }
    if (name === "style") inStyle = !selfClosing;
    out.push(`<${rawName}${attrs.join("")}${selfClosing ? "/" : ""}>`);
  }
  return out.join("");
}
