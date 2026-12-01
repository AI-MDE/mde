// Find in the open document: a search result opens its file, and the text it matched is marked
// in the rendered document, with the page scrolled to the match the result was for.
//
// The server's hit names a line of the file and gives that line as a snippet (ContentSearch.ts).
// A rendered document has no line numbers (markdown becomes headings, lists, tables), so the
// match to scroll to is chosen by its surroundings: the occurrence whose block (paragraph, list
// item, cell, heading, code line) shares the most words with the snippet. Every occurrence is
// marked; that one is the current one.
//
// Only text inside one text node is found (a match split by formatting, "pay<b>roll</b>", is
// not), and never inside diagrams, scripts, styles or an editor.

const SKIP = "script, style, svg, textarea, .mermaid, mark.search-hit";
const BLOCK = "p, li, td, th, h1, h2, h3, h4, h5, h6, pre, blockquote, dd, dt, summary, figcaption";

export class DocumentFind {
  static HIT = "search-hit";
  static CURRENT = "search-hit-current";

  /** Removes every mark this left in `root`. */
  static clear(root) {
    if (!root) return;
    const parents = new Set();
    for (const mark of root.querySelectorAll(`mark.${DocumentFind.HIT}`)) {
      parents.add(mark.parentNode);
      mark.replaceWith(document.createTextNode(mark.textContent));
    }
    for (const parent of parents) parent?.normalize();
  }

  /**
   * Marks each occurrence of `text` (case-insensitive) in `root` and scrolls to the one that best
   * fits `snippet`. Returns the number of occurrences marked.
   */
  static apply(root, { text, snippet = "" } = {}) {
    DocumentFind.clear(root);
    const needle = String(text || "").trim().toLowerCase();
    if (!root || !needle) return 0;
    const marks = DocumentFind.mark(root, needle);
    if (!marks.length) return 0;
    const target = DocumentFind.best(marks, snippet, needle);
    target.classList.add(DocumentFind.CURRENT);
    target.scrollIntoView({ block: "center" });
    // Diagrams render after the text and move it: once more when they have.
    setTimeout(() => { if (target.isConnected) target.scrollIntoView({ block: "center" }); }, 400);
    return marks.length;
  }

  static mark(root, needle) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.parentElement?.closest(SKIP) || !node.nodeValue.toLowerCase().includes(needle)
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const marks = [];
    for (const node of nodes) {
      const value = node.nodeValue;
      const lower = value.toLowerCase();
      const fragment = document.createDocumentFragment();
      let from = 0;
      for (let at = lower.indexOf(needle); at >= 0; at = lower.indexOf(needle, at + needle.length)) {
        if (at > from) fragment.append(value.slice(from, at));
        const mark = document.createElement("mark");
        mark.className = DocumentFind.HIT;
        mark.textContent = value.slice(at, at + needle.length);
        fragment.append(mark);
        marks.push(mark);
        from = at + needle.length;
      }
      if (from < value.length) fragment.append(value.slice(from));
      node.replaceWith(fragment);
    }
    return marks;
  }

  // The occurrence whose block shares the most of the snippet's words; the first on a tie.
  static best(marks, snippet, needle) {
    const words = DocumentFind.words(snippet).filter((word) => word !== needle);
    if (!words.length) return marks[0];
    let best = marks[0], bestScore = -1;
    for (const mark of marks) {
      const block = (mark.closest(BLOCK) || mark.parentElement)?.textContent?.toLowerCase() || "";
      const score = words.reduce((sum, word) => sum + (block.includes(word) ? 1 : 0), 0);
      if (score > bestScore) { best = mark; bestScore = score; }
    }
    return best;
  }

  // A snippet's words, without markdown punctuation: what is left of its line once rendered.
  static words(snippet) {
    return String(snippet || "").toLowerCase().replace(/…/g, " ").replace(/[#*_`>\[\]()|"{}:,;]/g, " ")
      .split(/\s+/).filter((word) => word.length >= 3);
  }
}
