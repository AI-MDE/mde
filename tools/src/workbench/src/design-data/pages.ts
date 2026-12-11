import type { EntityMap, PageDefinition } from "@omnibuilder/runtime/model-types";
import fs from "node:fs";
import path from "node:path";
import { normalizeEntityView } from "./layout.ts";

export function pageSlug(name) { return String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page"; }

export function pageFields(entities, entityName, value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.length) throw Object.assign(new Error("A page must display at least one field"), { status: 400 });
  const attributes = entities.get(entityName)?.attributes || {}, fields = [...new Set(value)];
  if (fields.some(field => typeof field !== "string" || !attributes[field])) throw Object.assign(new Error("Page fields must be attributes of " + entityName), { status: 400 });
  return fields;
}

export function pagePanels(entities, entityFromPath, value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.length) throw Object.assign(new Error("A page must contain at least one panel"), { status: 400 });
  const ids = new Set();
  return value.map(panel => {
    if (!panel || typeof panel.id !== "string" || !panel.id.trim() || ids.has(panel.id)) throw Object.assign(new Error("Page panels require unique IDs"), { status: 400 });
    ids.add(panel.id);
    const entity = entityFromPath(panel.entity);
    if (!entity) throw Object.assign(new Error("Unknown panel entity"), { status: 400 });
    if (panel.controls !== undefined && (!Array.isArray(panel.controls) || panel.controls.some(control => typeof control !== "string"))) throw Object.assign(new Error("Panel controls must be a list of names"), { status: 400 });
    if (panel.items !== undefined && (!Array.isArray(panel.items) || panel.items.some(item => typeof item !== "string"))) throw Object.assign(new Error("Panel items must be a list of names"), { status: 400 });
    return { id: panel.id, label: String(panel.label || panel.id), kind: String(panel.kind || "panel"), entity, ...(panel.relationship ? { relationship: String(panel.relationship) } : {}), fields: pageFields(entities, entity, panel.fields), ...(panel.controls ? { controls: [...new Set(panel.controls)] } : {}), ...(panel.items ? { items: [...new Set(panel.items)] } : {}) };
  });
}

export function defaultPages() { return []; }

export class PageStore {
  pagesDirectories: string[];
  entities: EntityMap;
  getArchitecture: () => any;
  sourceFiles: Map<string, string>;
  pages: PageDefinition[];
  // pagesDirectories: one directory (typical, single-slice apps) or several (a sliced app —
  // see app/app-json-contract.md's "Application.specs.pages" — where each slice has its own
  // pages subfolder). All are loaded and merged; a new page's save target is the pages
  // directory belonging to the same slice as the page's entity — see #directoryForEntity —
  // falling back to the first directory when that can't be determined (a flat, single-slice
  // app, or an entity found in none of the slice directories entities came from).
  constructor({ pagesDirectory, pagesDirectories, entities, getArchitecture }: { pagesDirectory?: string; pagesDirectories?: string[]; entities: EntityMap; getArchitecture: () => any }) {
    this.pagesDirectories = pagesDirectories || (pagesDirectory ? [pagesDirectory] : []);
    this.entities = entities;
    this.getArchitecture = getArchitecture;
    this.sourceFiles = new Map();
    this.pages = this.#load();
  }

  #load() {
    const loaded = [];
    const ids = new Set();
    for (const directory of this.pagesDirectories) {
      if (!fs.existsSync(directory)) continue;
      for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".json")).sort()) {
        const artifact = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
        if (artifact.type !== "page" || !artifact.id || !artifact.entity || !artifact.name || !artifact.view) throw new Error("Invalid page artifact: " + path.join(directory, file));
        artifact.view = normalizeEntityView(artifact.view);
        if (artifact.layout?.displayStyle) artifact.layout.displayStyle = normalizeEntityView(artifact.layout.displayStyle);
        if (ids.has(artifact.id)) throw new Error("Duplicate page id: " + artifact.id);
        ids.add(artifact.id);
        this.sourceFiles.set(artifact.id, path.join(directory, file));
        loaded.push(artifact);
      }
    }
    return loaded.length ? loaded : defaultPages();
  }

  // The entity's own sourceFiles entry (see the runtime's loadEntities/loadEntitiesFrom) tells us
  // which directory that entity's JSON artifact lives in; a page's own pages subfolder is a
  // sibling of that. This is best-effort string matching against this store's known pages
  // directories, not a formal slice link, since PageStore only ever receives already-resolved
  // directory paths, not slice identity.
  #directoryForEntity(entityName) {
    const entityFile = this.entities.sourceFiles?.get(entityName);
    if (entityFile) {
      const entitySliceRoot = path.dirname(path.dirname(entityFile)); // .../<slice>/entities/x.json -> .../<slice>
      const match = this.pagesDirectories.find(dir => path.dirname(dir) === entitySliceRoot);
      if (match) return match;
    }
    return this.pagesDirectories[0];
  }

  #fileFor(page) {
    const existing = this.sourceFiles.get(page.id);
    if (existing) return existing;
    const directory = this.#directoryForEntity(page.entity);
    let target = path.join(directory, pageSlug(page.name) + ".json"), suffix = 2;
    while (fs.existsSync(target)) { target = path.join(directory, pageSlug(page.name) + "-" + suffix + ".json"); suffix++; }
    this.sourceFiles.set(page.id, target);
    return target;
  }

  #completeArtifact(page) {
    const architecture = this.getArchitecture();
    const rootEntity = this.entities.get(page.entity);
    const visibleFields = entityName => Object.entries(this.entities.get(entityName)?.attributes || {}).filter(([, spec]) => !(architecture.constraints?.hideGeneratedKeys && spec.generated)).map(([name]) => name);
    const panels = (page.panels?.length ? page.panels : (page.view === "profile" ? [{ id: "list", label: "List", kind: "list", entity: page.entity, fields: visibleFields(page.entity) }, { id: "detail", label: "Detail", kind: "detail", entity: page.entity, fields: visibleFields(page.entity) }] : [{ id: page.view, label: page.view === "grid" ? "Grid" : "List", kind: page.view, entity: page.entity, fields: visibleFields(page.entity) }])).map(panel => ({ ...panel, kind: panel.kind || (panel.id === "list" ? "list" : panel.id === "detail" ? "detail" : panel.id.startsWith("relation:") ? "related-list" : "panel") }));
    for (const [key, child] of Object.entries(rootEntity.relationships || {})) if (!panels.some(panel => panel.id === "relation:" + key)) panels.push({ id: "relation:" + key, label: child.label || key, kind: "related-list", entity: child.entity, relationship: key, fields: visibleFields(child.entity).filter(field => field !== child.foreignKey) });
    const entityNames = [...new Set<string>(panels.map(panel => panel.entity))], fieldDefinitions = {}, operations = [];
    for (const entityName of entityNames) {
      fieldDefinitions[entityName] = structuredClone(this.entities.get(entityName)?.attributes || {});
      for (const [name, spec] of Object.entries(this.entities.get(entityName)?.operations || {})) operations.push({ entity: entityName, name, label: spec.label || name, ...structuredClone(spec), panels: panels.filter(panel => panel.entity === entityName).map(panel => panel.id) });
    }
    const slug = page.slug || pageSlug(page.name);
    const priorRegions = new Map((page.layout?.regions || []).map(region => [region.panel, region]));
    const layout = { ...(page.layout || {}), displayStyle: page.view, regions: panels.map((panel, index) => ({ ...(priorRegions.get(panel.id) as Record<string, unknown>), panel: panel.id, order: index + 1, placement: panel.id === "list" ? "master" : panel.id === "detail" ? "detail" : "tabs" })) };
    return { ...page, type: "page", slug, route: "/pages/" + slug, panels, layout, fieldDefinitions, operations };
  }

  save(page) {
    Object.assign(page, this.#completeArtifact(page));
    const target = this.#fileFor(page), temporary = target + ".tmp";
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify(page, null, 2) + "\n");
    fs.renameSync(temporary, target);
  }

  remove(id) {
    const index = this.pages.findIndex(p => p.id === id);
    if (index < 0) return false;
    const [removed] = this.pages.splice(index, 1);
    const target = this.sourceFiles.get(removed.id);
    if (target && fs.existsSync(target)) fs.unlinkSync(target);
    this.sourceFiles.delete(removed.id);
    return true;
  }
}
