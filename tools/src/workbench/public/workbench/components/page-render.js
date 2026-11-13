// Renders a project page into an element other than #doc (a link preview, a stacked page) the way
// #doc renders it: the server's HTML in a .doc-render root (so #doc's content styles apply), its
// links resolved against the page's own folder, in-page anchors, object links and diagrams.
// A page fetched recently is reused, so hovering a link and then clicking it fetches it once.
import { getJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { bindWorkbenchFileLinks, bindMarkdownRelativeLinks, bindAnchorLinks, findHeading } from "../views/doc-viewer.js";

const FRESH_MS = 20000;
const ANCHOR_MARGIN_PX = 8;

// The heading a page link names ("glossary.md#order" → "order"); "" for a whole page or an in-page link.
export function anchorOf(link) {
  const href = link.getAttribute("href") || "";
  const at = href.indexOf("#");
  return at > 0 ? href.slice(at + 1) : "";
}

export class PageRenderer {
  #cache = new Map();
  #bindKnownObjectLinks;
  #renderMermaid;

  constructor({ bindKnownObjectLinks = () => {}, renderMermaid = () => {} } = {}) {
    this.#bindKnownObjectLinks = bindKnownObjectLinks;
    this.#renderMermaid = renderMermaid;
  }

  fetch(path) {
    const hit = this.#cache.get(path);
    if (hit && Date.now() - hit.at < FRESH_MS) return hit.data;
    const data = getJson(`/api/file?path=${encodeURIComponent(path)}`);
    this.#cache.set(path, { at: Date.now(), data });
    data.catch(() => this.#cache.delete(path));
    return data;
  }

  // The page's name as #doc's toolbar shows it: its spec header when it has one, else its title.
  titleHtml(data, path) {
    if (data.hasSpecHeader && data.specHeaderHtml) return data.specHeaderHtml;
    return escapeHtml(data.title || String(path).split("/").pop());
  }

  titleText(data, path) {
    return data.title || String(path).split("/").pop().replace(/\.(md|markdown|json)$/i, "");
  }

  render(root, data, path) {
    root.classList.add("doc-render");
    root.innerHTML = data.html || "";
    this.#bindKnownObjectLinks(root);
    bindWorkbenchFileLinks(root);
    bindMarkdownRelativeLinks(root, path);
    bindAnchorLinks(root);
    this.#renderMermaid(root);
  }

  // Scrolls the root itself (a positioned scroll container) to the heading, and nothing around it.
  scrollToAnchor(root, anchor) {
    const heading = findHeading(root, anchor);
    if (heading) root.scrollTop = Math.max(0, heading.offsetTop - ANCHOR_MARGIN_PX);
  }
}
