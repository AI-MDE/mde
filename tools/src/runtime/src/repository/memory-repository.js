import { randomUUID } from "node:crypto";
import { featureRegistry } from "../features/FeatureRegistry.ts";
import { logLine } from "../services/logging.js";

const blank = value => value == null || value === "";
const list = operand => Array.isArray(operand) ? operand : String(operand ?? "").split(",").map(value => value.trim()).filter(Boolean);
export const RULE_CONDITIONS = {
  present:    { operand: false, holds: value => !blank(value) },
  absent:     { operand: false, holds: value => blank(value) },
  equals:     { operand: true,  holds: (value, operand) => String(value ?? "") === String(operand ?? "") },
  notEquals:  { operand: true,  holds: (value, operand) => String(value ?? "") !== String(operand ?? "") },
  in:         { operand: true,  holds: (value, operand) => list(operand).includes(String(value ?? "")) },
  notIn:      { operand: true,  holds: (value, operand) => !list(operand).includes(String(value ?? "")) },
};
export function conditionHolds(record, field, condition) {
  const [name, operand] = typeof condition === "string" ? [condition, undefined] : [condition?.condition, condition?.value];
  const spec = RULE_CONDITIONS[name];
  if (!spec) return { supported: false, name };
  return { supported: true, name, holds: spec.holds(record[field], operand) };
}

export class MemoryStore {
  constructor(entities) {
    this.entities = entities;
    this.data = new Map([...entities.keys()].map(name => [name, new Map()]));
    this.historyData = new Map([...entities.keys()].map(name => [name, new Map()]));
  }

  execute(entityName, operationName, args = {}, tx) {
    const entity = this.#entity(entityName);
    const operation = entity.operations?.[operationName];
    if (!operation) throw new Error(`Unknown operation: ${entityName}.${operationName}`);
    logLine("store", `execute ${entityName}.${operationName}${args.id ? ` id=${args.id}` : ""}`);
    try {
      const result = this.#dispatch(entity, entityName, operationName, operation, args);
      logLine("store", `execute ${entityName}.${operationName} ok`);
      return result;
    } catch (error) {
      logLine("store", `execute ${entityName}.${operationName} failed: ${error.message}`);
      throw error;
    }
  }

  // A caller-visible transaction boundary spanning multiple execute() calls (Process's job),
  // distinct from the per-call commit/rollback each execute() already does on its own. Every
  // mutation here applies directly to live Map state with no undo log, so the only way to
  // guarantee earlier calls are undone when a later one fails is to restore the whole store to
  // a snapshot taken before the first call. Unlike snapshot()/hydrate() (used for JSON
  // persistence, where a shallow copy is fine because it immediately round-trips through
  // JSON.stringify), update()/#recordHistory() mutate records in place — a shallow snapshot
  // would share the same mutable objects with live data and "restore" nothing. structuredClone
  // gives this snapshot its own copies, isolated from whatever the transaction's steps mutate.
  beginTransaction() { return { snapshot: structuredClone(this.snapshot()) }; }
  commitTransaction(_tx) {}
  rollbackTransaction(tx) { this.hydrate(tx.snapshot); }

  #dispatch(entity, entityName, operationName, operation, args) {
    switch (operation.action) {
      case "create": return this.create(entityName, args.data ?? args, args.actor);
      case "get": return this.get(entityName, args.id);
      case "list": return this.list(entityName, args.where);
      case "update": return this.update(entityName, args.id, args.data ?? {}, args.actor);
      case "delete": return this.delete(entityName, args.id, args.actor);
      case "custom": return this.custom(entityName, operationName, args.id, args.data ?? args, args.actor);
      case "transition": return this.transition(entityName, args.id, operation.transition, args.actor);
      case "method": return this.method(entityName, operationName, args.id, args.data ?? args, args.actor);
      default: throw new Error(`Unsupported operation action: ${operation.action}`);
    }
  }

  create(entityName, input, actor="System") {
    const entity = this.#entity(entityName);
    const record = {};
    for (const [name, spec] of Object.entries(entity.attributes)) {
      let value = input[name];
      if (value == null && spec.default != null) value = spec.default;
      if (spec.generated && spec.type === "uuid" && value == null) value = randomUUID();
      if (spec.required && (value == null || value === "")) throw new Error(`${name} is required`);
      if (spec.type === "reference" && value != null) this.#assertReference(spec, value);
      if (value != null) record[name] = value;
    }
    const key = record[entity.key];
    if (!key) throw new Error(`Missing key ${entity.key}`);
    featureRegistry.run(entity, "beforeCreate", { record, input, actor });
    this.data.get(entityName).set(key, record);
    this.#recordHistory(entityName,key,"create",record,actor);
    return record;
  }

  list(entityName, where) {
    this.#entity(entityName);
    logLine("store", `list ${entityName}${where ? ` where=${JSON.stringify(where)}` : ""}`);
    const values = [...this.data.get(entityName).values()];
    if (!where) return values;
    return values.filter(record => Object.entries(where).every(([key, value]) => record[key] === value));
  }

  get(entityName, id) { this.#entity(entityName); logLine("store", `get ${entityName} id=${id}`); return this.data.get(entityName).get(id); }

  update(entityName, id, patch, actor="System") {
    const entity = this.#entity(entityName);
    const current = this.get(entityName, id);
    if (!current) return undefined;
    for (const [name, value] of Object.entries(patch)) {
      const spec = entity.attributes[name];
      if (!spec) throw new Error(`Unknown attribute: ${entityName}.${name}`);
      if (spec.readOnly) throw new Error(`${name} is read-only`);
      if (spec.type === "reference" && value != null) this.#assertReference(spec, value);
      current[name] = value;
    }
    this._checkConstraints(entity, current);
    featureRegistry.run(entity, "beforeUpdate", { record: current, patch, actor });
    this.#recordHistory(entityName,id,"update",current,actor);
    return current;
  }

  delete(entityName, id, actor="System") { this.#entity(entityName);const current=this.get(entityName,id);if(current)this.#recordHistory(entityName,id,"delete",current,actor);return this.data.get(entityName).delete(id); }

  history(entityName,id){this.#entity(entityName);return this.historyData.get(entityName).get(id)||[];}

  snapshot(){return {type:"data",records:Object.fromEntries([...this.data].map(([name,records])=>[name,[...records.values()]])),history:Object.fromEntries([...this.historyData].map(([name,records])=>[name,Object.fromEntries(records)]))};}

  // Replaces each entity's Map contents entirely rather than merging into it, so a record
  // created (or deleted) since the snapshot doesn't survive — required for transaction
  // rollback, where the store already holds state the snapshot must fully supersede rather
  // than merge with.
  // A stored snapshot can outlive the current model — an entity renamed, removed, or (as with a
  // migration to Markdown-authored entities) no longer declared at all. Startup shouldn't crash
  // over stale data for an entity that's simply gone from the model; skip it and report instead.
  hydrate(snapshot){
    for(const [name,records] of Object.entries(snapshot.records||{})){
      const entity=this.entities.get(name);
      if(!entity){console.warn(`[memory-repository] hydrate: skipping unknown entity "${name}" (${records.length} record(s) in snapshot)`);continue}
      const target=this.data.get(name);target.clear();
      for(const record of records){const key=record[entity.key];if(!key)throw new Error(`Missing key ${entity.key}`);target.set(key,record)}
    }
    for(const [name,records] of Object.entries(snapshot.history||{})){
      if(!this.entities.get(name)){console.warn(`[memory-repository] hydrate: skipping history for unknown entity "${name}"`);continue}
      const target=this.historyData.get(name);target.clear();
      for(const [id,events] of Object.entries(records))target.set(id,events)
    }
  }


  custom(entityName, operationName, id, args = {}, actor="System") {
    const entity = this.#entity(entityName), operation = entity.operations[operationName];
    const current = this.get(entityName, id);
    if (!current) return undefined;
    this._checkRules(entity, current, operation.rules, args);
    const patch = {};
    for (const [name, value] of Object.entries(operation.set ?? {})) patch[name] = typeof value === "string" && value.startsWith("$") ? args[value.slice(1)] : value;
    let result = Object.keys(patch).length ? this.update(entityName, id, patch, actor) : current;
    if (operation.create) {
      const data = {};
      for (const [name, value] of Object.entries(operation.create.data ?? {})) data[name] = value === "$self" ? id : (typeof value === "string" && value.startsWith("$") ? args[value.slice(1)] : value);
      result = this.create(operation.create.entity, data, actor);
    }
    return result;
  }

  transition(entityName, id, transitionName, actor="System") {
    const entity = this.#entity(entityName), transition = entity.transitions?.[transitionName], current = this.get(entityName, id);
    if (!current) return undefined;
    if (!transition) throw new Error(`Unknown transition: ${entityName}.${transitionName}`);
    const stateName = entity.stateAttribute;
    if (!transition.from.includes(current[stateName])) throw new Error(`Transition ${transitionName} is not allowed from ${current[stateName]}`);
    this._checkRules(entity, current, transition.rules);
    current[stateName] = transition.to;
    this._checkConstraints(entity, current);
    featureRegistry.run(entity, "beforeTransition", { record: current, transition, actor });
    this.#recordHistory(entityName,id,"transition",current,actor);
    return current;
  }

  method(entityName, operationName, id, args = {}, actor="System") {
    const entity = this.#entity(entityName), operation = entity.operations[operationName];
    const current = this.get(entityName, id);
    if (!current) return undefined;
    return this._invokeMethod(entity, operation.method, current, { ...args, ...this._resolveNeeds(entity, operation.needs, current) });
  }

  _resolveNeeds(entity, needs, record) {
    const resolved = {};
    for (const name of needs ?? []) {
      const relationship = entity.relationships?.[name];
      if (!relationship) throw new Error(`Unknown relationship: ${entity.name}.${name}`);
      resolved[name] = this.list(relationship.entity, { [relationship.foreignKey]: record[entity.key] });
    }
    return resolved;
  }

  _invokeMethod(entity, methodName, record, args) {
    const module = this.entities.appClasses?.get(entity.name);
    const fn = module?.[methodName];
    if (typeof fn !== "function") throw new Error(`Unknown App Class method: ${entity.name}.${methodName}`);
    return fn(record, args);
  }

  #recordHistory(entityName,id,action,record,actor){const entity=this.#entity(entityName);const historyMode=entity.features?.audit?.enabled!==false?entity.features?.audit?.history:undefined;if(!historyMode||historyMode==="none")return;const history=this.historyData.get(entityName),events=history.get(id)||[];events.push({action,at:new Date().toISOString(),actor,record:structuredClone(record)});history.set(id,events);}

  _checkRules(entity, record, names = [], extraArgs = {}) {
    for (const name of names) {
      const rule = entity.rules?.[name];
      if (!rule) throw new Error(`Unknown rule: ${entity.name}.${name}`);
      const kind = rule.kind ?? (rule.forbid ? "constraint" : "precondition");
      if (kind === "method") { this._runRuleMethod(entity, name, rule, record, extraArgs); continue; }
      if (kind !== "precondition") throw new Error(`Rule ${entity.name}.${name} is not a precondition`);
      if (rule.when && !this._whenHolds(entity, name, rule.when, record)) throw new Error(rule.message || rule.description || name);
    }
  }

  _runRuleMethod(entity, name, rule, record, extraArgs = {}) {
    const args = { ...extraArgs, ...this._resolveNeeds(entity, rule.needs, record) };
    const outcome = this._invokeMethod(entity, rule.method, record, args);
    const passed = typeof outcome === "boolean" ? outcome : outcome?.passed;
    if (!passed) throw new Error(outcome?.message || rule.message || rule.description || name);
  }

  _whenHolds(entity, ruleName, when, record) {
    return Object.entries(when).every(([field, condition]) => {
      if (condition === null || typeof condition !== "object") return record[field] === condition;
      const outcome = conditionHolds(record, field, condition);
      if (!outcome.supported) throw new Error(`Unsupported rule condition: ${entity.name}.${ruleName}.${field} ${outcome.name}`);
      return outcome.holds;
    });
  }

  _checkConstraints(entity, record) {
    for (const [name, rule] of Object.entries(entity.rules ?? {})) {
      const kind = rule.kind ?? (rule.forbid ? "constraint" : "precondition");
      // method-kind rules only run when an operation/transition explicitly names them via
      // _checkRules — unlike constraint-kind rules (global invariants), they are not implicitly
      // checked on every update just because they're declared on the entity.
      if (kind !== "constraint" || !rule.when || !this._whenHolds(entity, name, rule.when, record)) continue;
      for (const [field, condition] of Object.entries(rule.forbid ?? {})) {
        const outcome = conditionHolds(record, field, condition);
        if (!outcome.supported) throw new Error(`Unsupported rule condition: ${entity.name}.${name}.${field} ${outcome.name}`);
        if (outcome.holds) throw new Error(rule.message || rule.description || `Constraint ${entity.name}.${name} failed`);
      }
    }
  }

  related(entityName, id, attributeName) {
    const entity = this.#entity(entityName);
    const spec = entity.attributes[attributeName];
    if (!spec || spec.type !== "reference") throw new Error(`Not a reference: ${entityName}.${attributeName}`);
    const record = this.get(entityName, id);
    if (!record) return undefined;
    return this.get(spec.entity, record[attributeName]);
  }

  // A record's business label: its declared `display` attribute, recursing through that
  // attribute if it is itself a reference (e.g. an Assignment displays its Employee, which
  // displays its own name) — mirrors the same fallback the client used to compute per-row.
  // `display` may list several attributes (first and last name), joined with a space.
  businessLabel(entityName, record) {
    const entity = this.#entity(entityName);
    const fields = [].concat(entity.display || "name");
    if (fields.length > 1) return fields.map((f) => record?.[f]).filter(Boolean).join(" ");
    const field = fields[0], spec = entity.attributes[field], value = record?.[field];
    if (spec?.type === "reference" && value) {
      const target = this.get(spec.entity, value);
      return target ? this.businessLabel(spec.entity, target) : "Unknown";
    }
    return value || record?.name || this.#fallbackLabel(entity, record);
  }

  // No naming attribute (a transaction, an assignment): the record's first two plain values,
  // "Sale · 2026-01-15", rather than nothing.
  #fallbackLabel(entity, record) {
    if (!record) return "";
    const plain = Object.entries(entity.attributes || {})
      .filter(([name, spec]) => !spec.generated && name !== entity.key && ["string", "enum", "date", "datetime", "number"].includes(spec.type) && record[name] != null && record[name] !== "")
      .slice(0, 2).map(([name]) => String(record[name]));
    return plain.join(" · ");
  }

  // Resolves every reference-typed attribute on a record to its target's business label, so a
  // list/detail view can show "Engineering" instead of a department id without a client-side
  // fetch per reference per row.
  resolveLabels(entityName, record) {
    const entity = this.#entity(entityName), labels = {};
    if (!record) return labels;
    for (const [name, spec] of Object.entries(entity.attributes)) {
      if (spec.type !== "reference" || !record[name]) continue;
      const target = this.get(spec.entity, record[name]);
      labels[name] = target ? this.businessLabel(spec.entity, target) : "Unknown";
    }
    return labels;
  }

  #assertReference(spec, id) {
    if (!this.get(spec.entity, id)) throw new Error(`Reference not found: ${spec.entity} ${id}`);
  }

  #entity(name) {
    const entity = this.entities.get(name);
    if (!entity) throw new Error(`Unknown entity: ${name}`);
    return entity;
  }
}
