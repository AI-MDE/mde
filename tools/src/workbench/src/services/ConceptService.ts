// ConceptService: read-only cross-cutting views over the whole live entity/use-case/page model —
// grouped by concept type, grouped by declared tag, or as a relationship graph
// (loadTypesView/loadTagsView/loadGraphView in app.js). Extracted unchanged from routes.js's
// inline /api/concept-* handlers. MDEX's meta-model has a small, fixed set of concept types
// (entity/use-case/page/role) rather than an open-ended folder catalog, so this reads the live
// model directly instead of needing a separate types catalog file the way the reference
// Workbench does.
import path from "node:path";

interface Entity {
  attributes?: Record<string, { type?: string; entity?: string }>;
  relationships?: Record<string, { entity?: string }>;
  description?: string;
  tags?: string[];
}
interface UseCase {
  goal?: string;
  tags?: string[];
  steps?: { invoke?: { entity?: string; operation?: string } }[];
  inputs?: Record<string, { entity?: string }>;
}
interface Page { id: string; name?: string; tags?: string[]; }
interface ConceptServiceContext {
  appConfigDir: string;
  entities: Map<string, Entity> & { sourceFiles?: Map<string, string> };
  useCases: Map<string, UseCase> & { sourceFiles?: Map<string, string> };
  pages?: { pages: Page[]; sourceFiles?: Map<string, string> };
}

function relPath(appConfigDir: string, file?: string): string {
  return file ? path.relative(appConfigDir, file).split(path.sep).join("/") : "";
}

export class ConceptService {
  private readonly context: ConceptServiceContext;
  constructor(context: ConceptServiceContext) { this.context = context; }

  types() {
    const { appConfigDir, entities, useCases, pages } = this.context;
    const toItem = (title: string, file?: string) => ({ title, path: relPath(appConfigDir, file) });
    const groups = [
      { type: "entity", icon: "🧩", description: "Durable business concepts.", items: [...(entities.sourceFiles || [])].map(([n, f]) => toItem(n, f)) },
      { type: "use-case", icon: "▶️", description: "Behavioral specifications.", items: [...(useCases.sourceFiles || [])].map(([n, f]) => toItem(n, f)) },
      { type: "page", icon: "🖥️", description: "UI page/view definitions.", items: (pages?.pages || []).map(p => toItem(p.name || p.id, pages?.sourceFiles?.get(p.id))) },
    ].filter(g => g.items.length);
    return { groups };
  }

  // None of MDEX's artifacts declare tags today, so every item lands under "(untagged)" rather
  // than the view coming back empty or erroring — matches how a real spec file with no
  // frontmatter tags would behave in the reference Workbench.
  tags() {
    const { appConfigDir, entities, useCases, pages } = this.context;
    const toItem = (title: string, file?: string) => ({ title, path: relPath(appConfigDir, file) });
    const byTag = new Map<string, { title: string; path: string }[]>();
    function addItem(title: string, file: string | undefined, tags?: string[]) {
      const list = Array.isArray(tags) && tags.length ? tags : ["(untagged)"];
      for (const tag of list) {
        if (!byTag.has(tag)) byTag.set(tag, []);
        byTag.get(tag)!.push(toItem(title, file));
      }
    }
    for (const [name, file] of entities.sourceFiles || []) addItem(name, file, entities.get(name)?.tags);
    for (const [name, file] of useCases.sourceFiles || []) addItem(name, file, useCases.get(name)?.tags);
    for (const p of pages?.pages || []) addItem(p.name || p.id, pages?.sourceFiles?.get(p.id), p.tags);
    const groups = [...byTag.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([tag, items]) => ({ tag, items }));
    return { groups };
  }

  // Node-link diagram of entity attribute/relationship references and use-case step
  // invocations — MDEX already knows this graph precisely from the live model, so this emits
  // it directly rather than needing a markdown-link-scraping index.
  graph() {
    const { appConfigDir, entities, useCases } = this.context;
    const nodes: any[] = [], edges: any[] = [];
    for (const [name, file] of entities.sourceFiles || []) {
      nodes.push({ id: `entity:${name}`, title: name, type: "entity", path: relPath(appConfigDir, file), description: entities.get(name)?.description || "" });
    }
    for (const [name, file] of useCases.sourceFiles || []) {
      nodes.push({ id: `use-case:${name}`, title: name, type: "use-case", path: relPath(appConfigDir, file), description: useCases.get(name)?.goal || "" });
    }
    for (const [name, entity] of entities) {
      const targets = new Set<string>();
      for (const spec of Object.values(entity.attributes || {})) if (spec.type === "reference" && spec.entity) targets.add(spec.entity);
      for (const spec of Object.values(entity.relationships || {})) if (spec.entity) targets.add(spec.entity);
      for (const target of targets) if (entities.has(target)) edges.push({ from: `entity:${name}`, to: `entity:${target}` });
    }
    for (const [name, uc] of useCases) {
      for (const step of uc.steps || []) {
        if (!step.invoke) continue;
        const entityRef = step.invoke.entity?.startsWith("$") ? uc.inputs?.[step.invoke.entity.slice(1)]?.entity : step.invoke.entity;
        if (entityRef && entities.has(entityRef)) edges.push({ from: `use-case:${name}`, to: `entity:${entityRef}` });
      }
    }
    return { nodes, edges };
  }
}
