// Contracts for the runtime's extensible authored model. Individual feature payloads
// remain open while identity, source locations, and schema sections are explicit.
export interface ModelField {
  type?: string; entity?: string; foreignKey?: string; label?: string;
  generated?: boolean; rules?: string[]; action?: string; cardinality?: string;
  [key: string]: any;
}
export interface EntityDefinition {
  name: string; type: string; key?: string; tags?: string[];
  attributes?: Record<string, ModelField>;
  relationships?: Record<string, ModelField>;
  operations?: Record<string, ModelField>;
  rules?: Record<string, ModelField>;
  transitions?: Record<string, ModelField>;
  states?: { initial?: string; values?: string[] | Record<string, { terminal?: boolean }> };
  features?: Record<string, ModelField | boolean>;
  [key: string]: any;
}
export type SourceMap<T> = Map<string, T> & { sourceFiles: Map<string, string> };
export type EntityMap = SourceMap<EntityDefinition> & { entityClasses: Map<string, unknown> };
export interface PageDefinition {
  type: string; id: string; name: string; entity: string; view: string; route: string; slug: string;
  [key: string]: any;
}

export interface UseCaseDefinition { name: string; type: string; goal: string; steps: any[]; tags?: string[]; [key: string]: any; }
