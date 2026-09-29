// ConceptService: read-only cross-cutting views over the project's declared concepts — grouped by
// concept type, grouped by declared tag, or as a relationship graph (loadTypesView/loadTagsView/
// loadGraphView in app.js). Extracted unchanged from routes.js's inline /api/concept-* handlers,
// then split, then (types()/tags()/graph() all now) rebuilt on ConceptScanner (a plain filesystem
// scan of declared `type`/`tags`/links — see that file's own header) instead of the runtime
// plugin's entities/useCases Maps.
//
// Every one of these three views scans for ALL declared types, not a fixed list — an entity, a
// use-case and a page are not privileged; a rule, a role, an architecture doc, or any other
// concept type a project happens to declare via frontmatter/JSON `type:` gets its own group/nodes
// too. This mirrors the old reference Workbench's own concepts_by_type()/concept_graph()
// (workbench.old/src/workbench/index.py): concept_type_for() is never checked against an
// allowlist there either — every distinct value found becomes a real group. typeMeta() below
// (mde/method/metamodel/type-catalog.json, itself generated from the metamodel .md files — see
// that file's own $schema_note) is purely cosmetic (icon/description for whichever concept types
// the meta-model happens to define) and never gates whether a scanned type gets a group — a type
// the catalog doesn't recognize still appears, just without an icon, the same way the old code's
// meta_type_catalog() miss left icon/description blank rather than dropping the group.
//
// Graph edges are each document's own outgoing links (real markdown-link scrapes for a Markdown
// document, resolved attribute/relationship reference specs for a JSON one — see ConceptScanner's
// own header for why both count). The result: a Markdown-authored entity/use-case (frontmatter
// `type:`, no runtime-readable body) gets nodes AND edges here, same as a JSON one, and the view
// works identically whether or not the runtime plugin is even active.
import fs from "node:fs";
import path from "node:path";
import { knowledgeRoot } from "../../../paths.mjs";
import type { ConceptScanner } from "./ConceptScanner.ts";

// Loaded once, relative to this file, since type-catalog.json is repo-wide method knowledge, not
// per-application config — same lazy-cache pattern as FileService.ts's own folderCatalogTypes().
let TYPE_META: Map<string, { icon: string; description: string }> | null = null;
function typeMeta(): Map<string, { icon: string; description: string }> {
  if (TYPE_META) return TYPE_META;
  TYPE_META = new Map();
  try {
    const catalogPath = path.join(knowledgeRoot, "method", "metamodel", "type-catalog.json");
    const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
    for (const [type, meta] of Object.entries<any>(catalog.objectTypes || {})) {
      TYPE_META.set(type, { icon: meta?.icon || "", description: meta?.description || "" });
    }
  } catch { /* type-catalog.json missing/invalid: fall back to no icon/description */ }
  return TYPE_META;
}

export class ConceptService {
  private readonly scanner: ConceptScanner;
  constructor(scanner: ConceptScanner) {
    this.scanner = scanner;
  }

  types() {
    const scanned = this.scanner.scan();
    const groups = [...scanned.entries()]
      .filter(([, items]) => items.length)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([type, items]) => ({
        type,
        icon: typeMeta().get(type)?.icon ?? null,
        description: typeMeta().get(type)?.description ?? null,
        items: items.map((e) => ({ title: e.name, path: e.path })),
      }));
    return { groups };
  }

  // None of MDEX's artifacts declare tags today, so every item lands under "(untagged)" rather
  // than the view coming back empty or erroring — matches how a real spec file with no
  // frontmatter tags would behave in the reference Workbench.
  tags() {
    const scanned = this.scanner.scan();
    const byTag = new Map<string, { title: string; path: string }[]>();
    for (const entries of scanned.values()) {
      for (const e of entries) {
        const list = e.tags.length ? e.tags : ["(untagged)"];
        for (const tag of list) {
          if (!byTag.has(tag)) byTag.set(tag, []);
          byTag.get(tag)!.push({ title: e.name, path: e.path });
        }
      }
    }
    const groups = [...byTag.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([tag, items]) => ({ tag, items }));
    return { groups };
  }

  // Node-link diagram: a node per scanned document of ANY declared concept type (not just
  // entity/use-case/page), an edge per real link between two such documents (see ConceptScanner's
  // extractLinks/referencedEntityNames) — directly mirroring the old reference Workbench's
  // concept_graph(), which typed every node via concept_type_for() with no allowlist either. A
  // link to anything other than a known concept document (an external URL, a spec/method file, a
  // not-yet-typed draft) is simply not a node here and so can't become an edge either — same
  // filter the old implementation used.
  graph() {
    const scanned = this.scanner.scan();
    const nodes: any[] = [];
    const nodeByPath = new Map<string, string>(); // path -> node id
    for (const [type, entries] of scanned) {
      const icon = typeMeta().get(type)?.icon ?? null;
      for (const entry of entries) {
        const id = `${type}:${entry.name}`;
        nodes.push({ id, title: entry.name, type, icon, path: entry.path, description: entry.description || "" });
        nodeByPath.set(entry.path, id);
      }
    }
    const edges: any[] = [];
    const seen = new Set<string>();
    for (const entries of scanned.values()) {
      for (const entry of entries) {
        const fromId = nodeByPath.get(entry.path);
        if (!fromId) continue;
        for (const link of entry.links) {
          const toId = nodeByPath.get(link);
          if (!toId || toId === fromId) continue;
          const key = `${fromId}->${toId}`;
          if (seen.has(key)) continue;
          seen.add(key);
          edges.push({ from: fromId, to: toId });
        }
      }
    }
    return { nodes, edges };
  }
}
