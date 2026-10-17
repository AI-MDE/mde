/**
 * A runtime Feature: the runtime's realization of one of the Method's optional Features (or a
 * design word such as `unique`), by its id (method/optional-features/catalog.json).
 *
 * A Feature may add model elements to an entity at load time (`contributions`), and take part in
 * the engine's lifecycle. Its hooks may be async and may refuse (throw a RuntimeError). Each gets
 * the context of the change: `{ entity, record, current, patch, input, actor, store, config }`
 * (`record` is the record as it will be written; `current` the stored one, on an update, transition,
 * or delete). `beforeDelete` may return `{ keep: patch }`: the record is kept, changed by the patch,
 * instead of removed. `visible` says whether a record shows in a list.
 */
export class Feature {
  name: string;
  constructor(name: string) {
    this.name = name;
  }

  contributions(_entity: any, _config: any = {}): { attributes?: Record<string, object> } {
    return {};
  }

  beforeCreate(_context: any): unknown { return undefined; }
  beforeUpdate(_context: any): unknown { return undefined; }
  beforeDelete(_context: any): unknown { return undefined; }
  beforeTransition(_context: any): unknown { return undefined; }
  visible(_record: Record<string, unknown>, _config: any = {}): boolean { return true; }
}
