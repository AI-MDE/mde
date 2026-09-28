import { Entity } from "./Entity.ts";
import { Process } from "./Process.ts";

export class App {
  constructor({ metaModel, repository, features, services = {}, authorization } = {}) {
    this.metaModel = metaModel;
    this.repository = repository;
    this.features = features;
    this.services = services;
    this.authorization = authorization;
    this.entities = new Map();
  }

  getEntity(name) {
    if (!this.entities.has(name)) {
      const definition = this.metaModel?.entities?.get?.(name) ?? this.metaModel?.getEntity?.(name);
      if (!definition) throw new Error(`Unknown entity: ${name}`);
      this.entities.set(name, new Entity({ app: this, definition }));
    }
    return this.entities.get(name);
  }

  getProcess(name) {
    const definition = this.metaModel?.processes?.get?.(name) ?? this.metaModel?.useCases?.get?.(name) ?? this.metaModel?.getProcess?.(name);
    if (!definition) throw new Error(`Unknown process: ${name}`);
    return new Process({ app: this, definition });
  }

  execute(entityName, operation, args = {}, tx) {
    return this.getEntity(entityName).execute(operation, args, tx);
  }

  executeProcess(name, input = {}) {
    return this.getProcess(name).execute(input);
  }
}
