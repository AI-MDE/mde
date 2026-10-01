import type { EntityMap } from "../../model-types.ts";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { featureRegistry } from "../features/FeatureRegistry.ts";

const appDirectory = path.join(import.meta.dirname, "..", "..", "..", "..", "app", "src");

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

export async function loadEntities(directory) {
  const entities = new Map() as EntityMap;
  entities.sourceFiles = new Map();
  entities.appClasses = new Map();
  // A new app may not have created its entities folder yet: that is an empty model, not an error.
  if (!fs.existsSync(directory)) return entities;
  for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".json"))) {
    const artifact = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
    if (artifact.type !== "entity" || !artifact.name || !artifact.attributes) throw new Error(`Invalid entity artifact: ${file}`);
    // Normalize legacy files at the boundary; consumers and subsequent saves use relationships.
    if (Object.hasOwn(artifact, "children")) {
      if (Object.hasOwn(artifact, "relationships")) throw new Error(`Ambiguous entity artifact ${file}: declare relationships only, not both relationships and children`);
      artifact.relationships = artifact.children;
      delete artifact.children;
    }
    applyFeatureContributions(artifact);
    entities.set(artifact.name, artifact);
    entities.sourceFiles.set(artifact.name, path.join(directory, file));
    const appClassFile = path.join(appDirectory, `${artifact.name}.ts`);
    if (fs.existsSync(appClassFile)) entities.appClasses.set(artifact.name, await import(pathToFileURL(appClassFile).href));
  }
  return entities;
}
