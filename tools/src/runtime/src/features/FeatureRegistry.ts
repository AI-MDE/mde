import { AuditFeature } from "./AuditFeature.ts";

export class FeatureRegistry {
  constructor(features = [new AuditFeature()]) {
    this.features = new Map(features.map(feature => [feature.name, feature]));
  }

  get(name) {
    return this.features.get(name);
  }

  enabledFor(entity) {
    return Object.entries(entity.features || {})
      .filter(([, config]) => config === true || config?.enabled !== false)
      .map(([name, config]) => ({
        feature: this.get(name),
        config: config === true ? {} : config
      }))
      .filter(entry => entry.feature);
  }

  run(entity, event, context = {}) {
    for (const { feature, config } of this.enabledFor(entity)) {
      const handler = feature[event];
      if (typeof handler === "function") handler.call(feature, { ...context, config });
    }
  }
}

export const featureRegistry = new FeatureRegistry();
