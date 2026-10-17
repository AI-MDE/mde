// The Features the runtime realizes, by the Method's id. An entity's Features are the ones its
// design applies and the catalog's defaults (the model loader puts them on `entity.features`, by
// their canonical id); each one the runtime implements takes part in the engine's lifecycle.
//
// Some Features the engine itself realizes, with no code of their own here: its transitions are a
// state machine, each change is one transaction, Authorization is role-based access, its refusals
// are the standard errors, an update is a partial one, a referenced record is not deleted, and the
// storage Features have nothing to do on a JSON store. Anything else an entity applies is not
// realized by the runtime, and the model says so (`realization`), so a client or a check can tell.
import { Feature } from "./Feature.ts";
import { AuditFeature } from "./AuditFeature.ts";
import { OptimisticConcurrencyFeature, SoftDeleteFeature, ImmutableRecordFeature, UniqueFeature } from "./data-features.ts";

export const REALIZED_BY_ENGINE = new Set([
  "state-machine", "aggregate-transaction", "role-based-access", "standard-errors", "partial-update",
  "restricted-delete", "last-write-wins", "storage-naming", "foreign-key-indexes",
  // design words the engine reads from the model itself
  "index", "label", "display.label",
]);

type Config = boolean | { enabled?: boolean; [key: string]: unknown };

export class FeatureRegistry {
  features: Map<string, Feature>;
  constructor(features: Feature[] = [new AuditFeature(), new OptimisticConcurrencyFeature(), new SoftDeleteFeature(), new ImmutableRecordFeature(), new UniqueFeature()]) {
    this.features = new Map(features.map((feature) => [feature.name, feature]));
  }

  get(name: string) {
    return this.features.get(name);
  }

  /** Whether the runtime realizes this Feature: by an implementation here, or by the engine itself. */
  realizes(name: string) {
    return this.features.has(name) || REALIZED_BY_ENGINE.has(name);
  }

  enabledFor(entity: { features?: Record<string, Config> }) {
    return Object.entries(entity.features || {})
      .filter(([, config]) => config === true || (typeof config === "object" && config?.enabled !== false))
      .map(([name, config]) => ({ feature: this.get(name), config: typeof config === "object" ? config : {} }))
      .filter((entry): entry is { feature: Feature; config: Record<string, unknown> } => !!entry.feature);
  }

  /**
   * Runs one lifecycle event through the entity's Features, in turn. Returns what `beforeDelete` asks
   * to keep, and the condition a write must meet (`expect`: optimistic concurrency's version).
   */
  async run(entity: any, event: string, context: Record<string, unknown> = {}) {
    let keep: Record<string, unknown> | undefined;
    let expect: { attribute: string; value: unknown } | undefined;
    for (const { feature, config } of this.enabledFor(entity)) {
      const handler = (feature as any)[event];
      if (typeof handler !== "function") continue;
      const outcome = await handler.call(feature, { ...context, entity, config });
      if (outcome && typeof outcome === "object" && "keep" in outcome) keep = { ...keep, ...(outcome as any).keep };
      if (outcome && typeof outcome === "object" && "expect" in outcome) expect = (outcome as any).expect;
    }
    return { keep, expect };
  }

  /** Whether a record shows in the entity's lists. */
  visible(entity: any, record: Record<string, unknown>) {
    return this.enabledFor(entity).every(({ feature, config }) => feature.visible(record, config));
  }
}

export const featureRegistry = new FeatureRegistry();
