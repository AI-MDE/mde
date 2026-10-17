// What an entity's enabled Features contribute to it at load time (src/features/: audit adds its
// createdAt, createdBy, ... attributes). Shared by the model loader and the requirement readers.
import { featureRegistry } from "../features/FeatureRegistry.ts";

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
