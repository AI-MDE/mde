import { AuditFeature } from "./AuditFeature.ts";

export class FeatureRegistry {
  features: Map<string, AuditFeature>;
  constructor(features = [new AuditFeature()]) {
    this.features = new Map(features.map(feature => [feature.name, feature]));
  }

  get(name) {
    return this.features.get(name);
  }

  enabledFor(entity: { features?: Record<string, boolean | { enabled?: boolean }> }) {
    return Object.entries(entity.features || {})
      .filter(([, config]) => config === true || (typeof config === "object" && config?.enabled !== false))
      .map(([name, config]) => ({
        feature: this.get(name),
        config: typeof config === "object" ? config : {}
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
