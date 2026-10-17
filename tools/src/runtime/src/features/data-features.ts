// The runtime's realizations of the data Features (method/optional-features/data/) and the design
// word `unique`, on the JSON store.
import { Feature } from "./Feature.ts";
import { conflict, duplicate, RuntimeError } from "../engine/errors.ts";

const blank = (value: unknown) => value == null || value === "";
const source = (name: string) => ({ type: "feature", name });

/** optimistic-concurrency: a write carries the version it read; a stale one is refused, and nothing is written. */
export class OptimisticConcurrencyFeature extends Feature {
  constructor() { super("optimistic-concurrency"); }
  contributions(_entity: any, config: any = {}) {
    return { attributes: { [config.versionField || "version"]: { type: "number", generated: true, source: source(this.name), purpose: "concurrency" } } };
  }
  beforeCreate({ record, config = {} }: any) { record[config.versionField || "version"] = 1; }
  beforeUpdate({ record, current, patch = {}, config = {} }: any) {
    const field = config.versionField || "version";
    if (field in patch && Number(patch[field]) !== Number(current[field] ?? 1)) throw conflict("This record was changed by someone else since you read it: refresh it and try again.");
    record[field] = Number(current[field] ?? 1) + 1;
  }
  beforeTransition(context: any) { this.beforeUpdate({ ...context, patch: {} }); }
}

/** soft-delete: delete marks the record deactivated, with the time; lists leave it out; reads by id still see it. */
export class SoftDeleteFeature extends Feature {
  constructor() { super("soft-delete"); }
  contributions(_entity: any, config: any = {}) {
    return { attributes: { [config.field || "deactivatedAt"]: { type: "datetime", readOnly: true, source: source(this.name), purpose: "soft-delete" } } };
  }
  beforeDelete({ config = {} }: any) { return { keep: { [config.field || "deactivatedAt"]: new Date().toISOString() } }; }
  visible(record: Record<string, unknown>, config: any = {}) { return blank(record[config.field || "deactivatedAt"]); }
}

/** immutable-record: records are only inserted and read. */
export class ImmutableRecordFeature extends Feature {
  constructor() { super("immutable-record"); }
  #refuse(what: string): never { throw new RuntimeError(409, `This record cannot be ${what} once it is written.`, [], { code: "immutable" }); }
  beforeUpdate() { this.#refuse("changed"); }
  beforeTransition() { this.#refuse("changed"); }
  beforeDelete() { this.#refuse("deleted"); }
}

/**
 * unique (a design word): each set of columns holds no two records with the same values. The
 * columns are the design's (`{ "columns": [["employee_number"]] }`), matched to the attributes
 * stored in them; a set with a blank value is not compared.
 */
export class UniqueFeature extends Feature {
  constructor() { super("unique"); }
  async #check({ entity, record, store, config = {} }: any) {
    const byColumn = (column: string) => Object.keys(entity.attributes || {}).find((a) => (entity.attributes[a].column ?? a) === column) ?? column;
    const key = entity.key || "id";
    for (const columns of config.columns || []) {
      const attributes = [].concat(columns).map(byColumn);
      if (attributes.some((a) => blank(record[a]))) continue;
      const others = (await store.all(entity.name)).filter((r: any) => String(r[key]) !== String(record[key]));
      if (others.some((r: any) => attributes.every((a) => String(r[a]) === String(record[a])))) {
        throw duplicate(`Another ${entity.title || entity.name} already has this ${attributes.map((a) => entity.attributes[a]?.label || a).join(" and ")}.`);
      }
    }
  }
  beforeCreate(context: any) { return this.#check(context); }
  beforeUpdate(context: any) { return this.#check(context); }
  beforeTransition(context: any) { return this.#check(context); }
}
