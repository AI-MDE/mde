import { Feature } from "./Feature.ts";

const source = { type: "feature", name: "audit-trail" };

export class AuditFeature extends Feature {
  constructor() {
    super("audit-trail");
  }

  contributions(_entity, config: Record<string, boolean> = {}) {
    const enabled = config.enabled !== false;
    if (!enabled) return {};

    const attributes: Record<string, { type: string; readOnly: boolean; source: typeof source; purpose: string }> = {};
    if (config.created !== false) {
      attributes.createdAt = {
        type: "datetime",
        readOnly: true,
        source,
        purpose: "audit"
      };
    }
    if (config.createdBy !== false) {
      attributes.createdBy = {
        type: "string",
        readOnly: true,
        source,
        purpose: "audit"
      };
    }
    if (config.updated !== false) {
      attributes.updatedAt = {
        type: "datetime",
        readOnly: true,
        source,
        purpose: "audit"
      };
    }
    if (config.updatedBy !== false) {
      attributes.updatedBy = {
        type: "string",
        readOnly: true,
        source,
        purpose: "audit"
      };
    }
    return { attributes };
  }

  beforeCreate({ record, actor = "System", now = new Date().toISOString(), config = {} }: { record: Record<string, unknown>; actor?: string; now?: string; config?: Record<string, boolean> }) {
    if (config.created !== false) record.createdAt = now;
    if (config.createdBy !== false) record.createdBy = actor;
    if (config.updated !== false) record.updatedAt = now;
    if (config.updatedBy !== false) record.updatedBy = actor;
  }

  beforeUpdate({ record, actor = "System", now = new Date().toISOString(), config = {} }: { record: Record<string, unknown>; actor?: string; now?: string; config?: Record<string, boolean> }) {
    if (config.updated !== false) record.updatedAt = now;
    if (config.updatedBy !== false) record.updatedBy = actor;
  }

  beforeTransition(context) {
    this.beforeUpdate(context);
  }
}
