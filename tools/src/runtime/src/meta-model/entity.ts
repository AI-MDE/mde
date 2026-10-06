import type { EntityMap } from "../../model-types.ts";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { featureRegistry } from "../features/FeatureRegistry.ts";
import { parseEntityMarkdown, isEntityMarkdown, entityName, deriveRelationships } from "./entity-markdown.ts";


export function applyFeatureContributions(entity, registry = featureRegistry) {
  for (const { feature, config } of registry.enabledFor(entity)) {
    const contributions = feature.contributions(entity, config) || {};
    for (const [name, spec] of Object.entries(contributions.attributes || {})) {
      const existing = entity.attributes?.[name];
      if (existing && !(existing.source?.type === "feature" && existing.source?.name === feature.name)) {
        throw new Error(`Feature "${feature.name}" cannot contribute ${entity.name}.${name}; the model element already exists.`);
      }
      entity.attributes[name] = spec;
    }
  }
  return entity;
}

// The names of the Markdown entities in these folders, under every form a link or type may use
// (file base name, name, slug), so an entity in one folder resolves one in another: entities live
// in their ABE folders, and a relationship may cross between ABEs.
export function entityNamesIn(directories: string[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const directory of directories) {
    if (!fs.existsSync(directory)) continue;
    for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".md") && f !== "README.md")) {
      const text = fs.readFileSync(path.join(directory, file), "utf8");
      if (!isEntityMarkdown(text)) continue;
      const n = entityName(text, file);
      names.set(path.basename(file, ".md").toLowerCase(), n); names.set(n.toLowerCase(), n); names.set(n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), n);
    }
  }
  return names;
}

// `knownNames`: the entity names of the other folders read with this one (entityNamesIn), so its
// specs' links and reference types resolve across folders. `appClassDir`: where the application
// keeps its App Classes (`<Entity>.ts` or `.js`, the functions its `method` operations and rules
// call); none, and the application has none.
export async function loadEntities(directory, knownNames?: Map<string, string>, { appClassDir }: { appClassDir?: string } = {}) {
  const entities = new Map() as EntityMap;
  entities.sourceFiles = new Map();
  entities.appClasses = new Map();
  // A new app may not have created its entities folder yet: that is an empty model, not an error.
  if (!fs.existsSync(directory)) return entities;
  // Entity specs written the Method's way (Markdown, `type: entity`) are read as written; a JSON
  // definition of the same entity is an error, since the two would drift apart.
  const markdown = fs.readdirSync(directory).filter(f => f.endsWith(".md") && f !== "README.md")
    .map(f => ({ file: f, text: fs.readFileSync(path.join(directory, f), "utf8") }))
    .filter(({ text }) => isEntityMarkdown(text));
  const names = new Map<string, string>(knownNames ?? []);
  for (const { file, text } of markdown) { const n = entityName(text, file); names.set(path.basename(file, ".md").toLowerCase(), n); names.set(n.toLowerCase(), n); names.set(n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), n); }
  const fromMarkdown = new Map<string, any>();
  for (const { file, text } of markdown) {
    const definition = parseEntityMarkdown(text, file, names);
    applyFeatureContributions(definition);
    fromMarkdown.set(definition.name, definition);
    entities.set(definition.name, definition);
    entities.sourceFiles.set(definition.name, path.join(directory, file));
  }
  deriveRelationships(fromMarkdown);
  for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".json"))) {
    const artifact = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
    if (artifact.type !== "entity" || !artifact.name || !artifact.attributes) throw new Error(`Invalid entity artifact: ${file}`);
    // Normalize legacy files at the boundary; consumers and subsequent saves use relationships.
    if (Object.hasOwn(artifact, "children")) {
      if (Object.hasOwn(artifact, "relationships")) throw new Error(`Ambiguous entity artifact ${file}: declare relationships only, not both relationships and children`);
      artifact.relationships = artifact.children;
      delete artifact.children;
    }
    if (fromMarkdown.has(artifact.name)) throw new Error(`Entity ${artifact.name} is defined twice, in ${file} and in Markdown; keep the Markdown spec only`);
    applyFeatureContributions(artifact);
    entities.set(artifact.name, artifact);
    entities.sourceFiles.set(artifact.name, path.join(directory, file));
  }
  if (appClassDir) {
    for (const name of entities.keys()) {
      const file = [".ts", ".js"].map((ext) => path.join(appClassDir, name + ext)).find((f) => fs.existsSync(f));
      if (file) entities.appClasses.set(name, await import(pathToFileURL(file).href));
    }
  }
  return entities;
}
