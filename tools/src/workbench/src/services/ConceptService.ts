// Concept views discover declared types independently of model metadata.
// Model type definitions (anywhere in the metamodel tree) supply optional icons and descriptions.
import type { ConceptIndex } from "./ProjectIndex.ts";
import { readTypeMetadata } from "./TypeMetadata.ts";

export class ConceptService {
  private readonly scanner: ConceptIndex;
  constructor(scanner: ConceptIndex) {
    this.scanner = scanner;
  }

  types() {
    const scanned = this.scanner.scan();
    const typeMeta = readTypeMetadata();
    const groups = [...scanned.entries()]
      .filter(([, items]) => items.length)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([type, items]) => ({
        type,
        icon: typeMeta.get(type)?.icon ?? null,
        description: typeMeta.get(type)?.description ?? null,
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
  // entity/use-case/page), an edge per real link between two such documents (see ConceptIndex's
  // extractLinks/referencedEntityNames) — directly mirroring the old reference Workbench's
  // concept_graph(), which typed every node via concept_type_for() with no allowlist either. A
  // link to anything other than a known concept document (an external URL, a spec/method file, a
  // not-yet-typed draft) is simply not a node here and so can't become an edge either — same
  // filter the old implementation used.
  graph() {
    const scanned = this.scanner.scan();
    const typeMeta = readTypeMetadata();
    const nodes: any[] = [];
    const nodeByPath = new Map<string, string>(); // path -> node id
    for (const [type, entries] of scanned) {
      const icon = typeMeta.get(type)?.icon ?? null;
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
