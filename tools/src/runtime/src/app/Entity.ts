export class Entity {
  constructor({ app, definition }) {
    this.app = app;
    this.definition = definition;
    this.name = definition.name;
  }

  get(id) { return this.app.repository.get(this.name, id); }
  find(criteria = {}) { return this.app.repository.list(this.name, criteria); }
  create(data, context = {}) { return this.execute("create", { data, ...context }); }
  update(id, data, context = {}) { return this.execute("update", { id, data, ...context }); }
  delete(id, context = {}) { return this.execute("delete", { id, ...context }); }

  execute(operationName, args = {}, tx) {
    // This is the application-semantics boundary. Rules, transitions, feature hooks,
    // custom entity classes and authorization move here as they are extracted from
    // the legacy repositories.
    const operation = this.definition.operations?.[operationName];
    if (!operation) throw new Error(`Unknown operation: ${this.name}.${operationName}`);
    return this.app.repository.execute(this.name, operationName, args, tx);
  }
}
