// The relationships one entity's references imply on another: each parent gets a to-many
// relationship for each child that references it, with the role, cardinality, kind, and cascade of
// the parent's own Relationships row when it has one. Shared by the model loader and the
// requirement readers.
import type { EntityDefinition } from "../../model-types.ts";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const camel = (s: string) => slug(s).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
// An entity's name as an attribute or relationship name: LeaveRequest -> leaveRequest.
const lowerFirst = (s: string) => /\s/.test(s) ? camel(s) : s.charAt(0).toLowerCase() + s.slice(1);

/** One row of an entity's Relationships table. */
export interface RelationshipSpec {
  entity: string; role: string; cardinality: string; kind: string;
  cascade: { update?: string; delete?: string }; description: string;
}

/** Each parent gets the relationships its children's references imply. */
export function deriveRelationships(entities: Map<string, EntityDefinition>) {
  for (const child of entities.values()) {
    for (const [attr, field] of Object.entries(child.attributes || {})) {
      if (field.type !== "reference" || !field.entity) continue;
      const parent = entities.get(field.entity);
      if (!parent) continue;
      parent.relationships ||= {};
      const name = lowerFirst(child.name) + "s";
      if (parent.relationships[name]) continue;
      // The parent's own Relationships table row for this child, when it has one, gives its role,
      // cardinality, kind, and cascade.
      const spec = (parent.relationshipSpecs as RelationshipSpec[] | undefined)?.find((r) => r.entity === child.name);
      parent.relationships[name] = { entity: child.name, foreignKey: attr, cardinality: spec?.cardinality || "0..*", label: `${child.name}s`,
        ...(spec?.role ? { role: spec.role } : {}), ...(spec?.kind ? { kind: spec.kind } : {}), ...(spec && Object.keys(spec.cascade).length ? { cascade: spec.cascade } : {}) };
    }
  }
}
