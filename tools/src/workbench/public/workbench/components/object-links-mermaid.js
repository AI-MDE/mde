// Two small, unrelated-but-both-tiny doc-rendering helpers bundled in one module since neither
// is large enough to warrant its own file:
//
// bindKnownObjectLinks/loadObject: an older, separate "known object" lookup
// (/api/object/:id) — distinct from the current tree/file system, predates it. Rendered
// markdown can still contain [text](#object-id)-style links that resolve through this.
//
// renderMermaid/looksLikeMermaid: inline ```mermaid code blocks (or keyword-detected ones) in
// rendered markdown, via the vendored mermaid.js global (window.mermaid) — no import, same as
// cytoscape in concepts-view.js.
//
// MermaidLayout: the layout the diagrams are drawn with, the core setting "Diagram layout"
// (plugins.diagramLayout, families.json; specs/design/workbench/diagrams.md). ELK, the default,
// is the vendored @mermaid-js/layout-elk (vendor/mermaid-layout-elk/), loaded on the first diagram;
// if it cannot be loaded the diagrams are drawn with Mermaid's standard layout.
import { getJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { NavPreferences } from "../services/nav-preferences.js";

const DiagramLayout = Object.freeze({ Elk: "elk", Standard: "standard" });
const ELK_LOADERS = "/vendor/mermaid-layout-elk/mermaid-layout-elk.esm.min.mjs";
// ELK's options for Mermaid: edges between the same boxes share a line, and boxes are placed to
// keep edges short and straight (the network-simplex strategy).
const ELK_OPTIONS = Object.freeze({ mergeEdges: true, nodePlacementStrategy: "NETWORK_SIMPLEX" });

class MermaidLayout {
  static shared = new MermaidLayout();

  #elk = null; // the promise of ELK's registration: true when registered, false when it failed

  // Mermaid's configuration for the chosen layout; ELK is registered with Mermaid once, first.
  async ready() {
    if (MermaidLayout.chosen() !== DiagramLayout.Elk) return { layout: "dagre" };
    return (await this.registerElk()) ? { layout: "elk", elk: ELK_OPTIONS } : { layout: "dagre" };
  }

  static chosen() {
    return NavPreferences.running?.diagramLayout === DiagramLayout.Standard ? DiagramLayout.Standard : DiagramLayout.Elk;
  }

  registerElk() {
    this.#elk ??= import(ELK_LOADERS)
      .then(({ default: loaders }) => { mermaid.registerLayoutLoaders(loaders); return true; })
      .catch((err) => { console.warn("[workbench] ELK layout could not be loaded; using the standard layout", err); return false; });
    return this.#elk;
  }
}

let loadFile = () => {};

export function init(deps) {
  ({ loadFile } = deps);
}

export function bindKnownObjectLinks(root) {
  root.querySelectorAll("[data-object-id]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      loadObject(a.dataset.objectId);
    });
  });
}

export async function loadObject(id) {
  const data = await getJson(`/api/object/${encodeURIComponent(id)}`);
  const box = document.getElementById("selected");
  if (!data.found) {
    box.innerHTML = `<p><strong>${escapeHtml(id)}</strong></p><p>Referenced, but no defining heading was found.</p>`;
    return;
  }
  const o = data.object;
  box.innerHTML = `
    <p><span class="badge">${escapeHtml(o.type)}</span></p>
    <h3>${escapeHtml(o.id)}</h3>
    <p>${escapeHtml(o.label || "")}</p>
    <p><strong>File:</strong><br><a href="#" id="selectedFile">${escapeHtml(o.file)}</a></p>
    ${o.line ? `<p><strong>Line:</strong> ${o.line}</p>` : ""}
    <p><strong>Related:</strong><br>${(data.related || []).map(escapeHtml).join(", ") || "None"}</p>
    <p><strong>Referenced by:</strong><br>${(data.references || []).map(escapeHtml).join("<br>") || "None"}</p>
  `;
  const selectedFile = document.getElementById("selectedFile");
  if (selectedFile) {
    selectedFile.addEventListener("click", (e) => {
      e.preventDefault();
      loadFile(o.file);
    });
  }
}

// Mermaid diagram-type prefixes. Used as fallback detection when a code block
// is not tagged with `language-mermaid`. Order does not matter; longer-first
// is unnecessary because startsWith is exact on each entry. New diagram types
// added by Mermaid releases should be appended here.
const MERMAID_DIAGRAM_PREFIXES = [
  "graph ", "graph\n",
  "flowchart ", "flowchart\n",
  "sequenceDiagram",
  "classDiagram",
  "stateDiagram-v2", "stateDiagram",
  "erDiagram",
  "journey",
  "gantt",
  "pie",
  "gitGraph", "gitgraph",
  "requirementDiagram",
  "mindmap",
  "timeline",
  "quadrantChart",
  "xychart-beta",
  "block-beta",
  "architecture-beta",
  "C4Context", "C4Container", "C4Component", "C4Dynamic", "C4Deployment",
  "sankey-beta",
  "packet-beta",
];

function looksLikeMermaid(text, cssClass) {
  if (cssClass && cssClass.includes("language-mermaid")) return true;
  const trimmed = (text || "").trim();
  if (!trimmed) return false;
  // Skip a leading %%{init: ...}%% directive, which Mermaid allows before the
  // diagram-type keyword.
  let candidate = trimmed;
  if (candidate.startsWith("%%{")) {
    const directiveEnd = candidate.indexOf("}%%");
    if (directiveEnd !== -1) {
      candidate = candidate.slice(directiveEnd + 3).trimStart();
    }
  }
  return MERMAID_DIAGRAM_PREFIXES.some((prefix) => candidate.startsWith(prefix));
}

export function renderMermaid(root) {
  // Inline ```mermaid blocks (or matching keyword-detected code blocks) in
  // rendered markdown. Keep the ORIGINAL <pre> as a sibling fallback so that if
  // mermaid fails to parse the diagram, we still show the source text instead of a
  // blank panel. On successful render we remove the fallback.
  const converted = [];
  root.querySelectorAll("pre code").forEach((code) => {
    const text = code.textContent || "";
    const pre = code.parentElement;
    if (!pre || !looksLikeMermaid(text, code.className || "")) return;
    const div = document.createElement("div");
    div.className = "mermaid";
    div.textContent = text;
    const fallback = pre.cloneNode(true);      // keep the source as fallback
    fallback.classList.add("mermaid-fallback");
    fallback.hidden = true;
    pre.replaceWith(div);
    div.after(fallback);
    converted.push({ div, fallback });
  });

  if (converted.length && window.mermaid) {
    try {
      // mermaid.run is a promise; on parse error surface the source fallback so the
      // panel is never blank.
      MermaidLayout.shared.ready()
        .then((layout) => {
          mermaid.initialize({ startOnLoad: false, securityLevel: "loose", ...layout });
          return mermaid.run({ nodes: converted.map((c) => c.div) });
        })
        .then(() => converted.forEach((c) => c.fallback.remove()))
        .catch((err) => {
          console.warn("[workbench] mermaid render failed; showing source", err);
          converted.forEach((c) => { c.div.hidden = true; c.fallback.hidden = false; });
        });
    } catch (err) {
      console.warn("[workbench] mermaid init failed; showing source", err);
      converted.forEach((c) => { c.div.hidden = true; c.fallback.hidden = false; });
    }
  }
}
