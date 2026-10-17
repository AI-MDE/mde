// The runtime's operation engine: every read and change to an application's records goes through
// here. A change is worked out on a copy of the record, checked (required values, references,
// rules, constraints, authorization), and only then stored, inside a transaction, with its history.
// A refusal leaves nothing changed; a use case's steps succeed or fail together.
//
// Refusals are RuntimeErrors carrying their HTTP status (errors.ts). Anything else thrown is a
// fault: a defect, or a model the engine cannot run (a use case naming an input it does not declare).
import { randomUUID } from "node:crypto";
import type { EntityDefinition, EntityMap, ModelField } from "../../model-types.ts";
import { whenHolds, conditionHolds } from "../meta/conditions.ts";
import { featureRegistry as defaultFeatures } from "../features/FeatureRegistry.ts";
import { assertAuthorized } from "./authorization.ts";
import { invalid, notFound, conflict } from "./errors.ts";
import type { Store, StoredRecord } from "../store/json-store.ts";
import { logLine } from "../services/logging.js";

/** Who is asking: the actor recorded in history, the role checked against Authorization, and the
 *  development bypass that skips those checks. */
export type Caller = { actor?: string; role?: string; bypass?: boolean };
export const SYSTEM: Caller = { actor: "System", bypass: true };

type Rec = StoredRecord;
type UseCase = { name: string; steps?: { title?: string; invoke?: { entity: string; operation: string; arguments?: Record<string, unknown> } }[]; inputs?: Record<string, { entity?: string }>; outcome?: string };
type Features = { run(entity: EntityDefinition, event: string, context: Record<string, unknown>): void };

// How far a label may follow references (an Assignment shows its Employee, which shows its name).
const MAX_LABEL_DEPTH = 3;
const blank = (value: unknown) => value == null || value === "";

export function createEngine({ entities, useCases = new Map(), store, features = defaultFeatures }: {
  entities: EntityMap; useCases?: Map<string, UseCase>; store: Store; features?: Features;
}) {
  const entity = (name: string): EntityDefinition => {
    const e = entities.get(name);
    if (!e) throw notFound(`Unknown entity: ${name}`);
    return e;
  };
  const keyOf = (e: EntityDefinition) => e.key || "id";
  const actorOf = (caller: Caller) => caller.actor || "Workbench user";
  const authorize = (e: EntityDefinition, operation: string, caller: Caller, record?: Rec) => {
    if (!caller.bypass) assertAuthorized(e, operation, caller.role || "", record);
  };
  const where = (e: EntityDefinition, name: string) => `${e.name}.${name}`;

  // ---- checks ----

  async function assertReference(spec: ModelField, value: unknown) {
    if (blank(value)) return;
    if (!(await store.get(spec.entity, String(value)))) throw invalid(`Reference not found: ${spec.entity} ${value}`);
  }

  // Preconditions named by an operation or transition, and method rules (App Class functions).
  async function checkRules(e: EntityDefinition, record: Rec, names: string[] = [], args: Rec = {}) {
    for (const name of names) {
      const rule = e.rules?.[name];
      if (!rule) throw new Error(`Unknown rule: ${where(e, name)}`);
      const kind = rule.kind ?? (rule.forbid ? "constraint" : "precondition");
      if (kind === "method") {
        const outcome = invokeMethod(e, rule.method, record, { ...args, ...(await resolveNeeds(e, rule.needs, record)) });
        const passed = typeof outcome === "boolean" ? outcome : outcome?.passed;
        if (!passed) throw invalid(outcome?.message || rule.message || rule.description || name);
        continue;
      }
      if (kind !== "precondition") throw new Error(`Rule ${where(e, name)} is not a precondition`);
      if (rule.when && !whenHolds(rule.when, record, where(e, name))) throw invalid(rule.message || rule.description || name);
    }
  }

  // Constraints hold on every change: a constraint whose `when` holds forbids its conditions.
  function checkConstraints(e: EntityDefinition, record: Rec) {
    for (const [name, rule] of Object.entries(e.rules ?? {})) {
      const kind = rule.kind ?? (rule.forbid ? "constraint" : "precondition");
      if (kind !== "constraint" || !rule.when || !whenHolds(rule.when, record, where(e, name))) continue;
      for (const [field, condition] of Object.entries(rule.forbid ?? {})) {
        const outcome = conditionHolds(record, field, condition as never);
        if (!outcome.supported) throw new Error(`Unsupported rule condition: ${where(e, name)}.${field} ${outcome.name}`);
        if (outcome.holds) throw invalid(rule.message || rule.description || `Constraint ${where(e, name)} failed`);
      }
    }
  }

  async function resolveNeeds(e: EntityDefinition, needs: string[] = [], record: Rec) {
    const resolved: Rec = {};
    for (const name of needs) {
      const relationship = e.relationships?.[name];
      if (!relationship) throw new Error(`Unknown relationship: ${where(e, name)}`);
      resolved[name] = (await store.all(relationship.entity)).filter((r) => String(r[relationship.foreignKey]) === String(record[keyOf(e)]));
    }
    return resolved;
  }

  function invokeMethod(e: EntityDefinition, methodName: string, record: Rec, args: Rec) {
    const fn = (entities as EntityMap & { appClasses?: Map<string, Record<string, unknown>> }).appClasses?.get(e.name)?.[methodName];
    if (typeof fn !== "function") throw new Error(`Unknown App Class method: ${where(e, methodName)}`);
    return fn(record, args);
  }

  async function write(e: EntityDefinition, action: string, record: Rec, caller: Caller) {
    const id = String(record[keyOf(e)]);
    await store.put(e.name, id, record);
    await recordHistory(e, id, action, record, caller);
  }

  async function recordHistory(e: EntityDefinition, id: string, action: string, record: Rec, caller: Caller) {
    const audit = e.features?.["audit-trail"] as { enabled?: boolean; history?: string } | undefined;
    const mode = audit?.enabled !== false ? audit?.history : undefined;
    if (!mode || mode === "none") return;
    await store.appendHistory(e.name, id, { action, at: new Date().toISOString(), actor: actorOf(caller), record });
  }

  // ---- changes, without authorization (the public functions authorize first) ----

  async function doCreate(e: EntityDefinition, input: Rec, caller: Caller) {
    const record: Rec = {};
    for (const [name, spec] of Object.entries(e.attributes || {})) {
      let value = input[name];
      if (value == null && spec.default != null) value = spec.default;
      if (spec.generated && spec.type === "uuid" && blank(value)) value = randomUUID();
      if (spec.required && blank(value)) throw invalid(`${name} is required`);
      if (spec.type === "reference") await assertReference(spec, value);
      if (value != null) record[name] = value;
    }
    const id = record[keyOf(e)];
    if (blank(id)) throw invalid(`Missing key ${keyOf(e)}`);
    if (await store.get(e.name, String(id))) throw conflict(`${e.name} ${id} already exists`);
    await checkRules(e, record, e.operations?.create?.rules);
    checkConstraints(e, record);
    features.run(e, "beforeCreate", { record, input, actor: actorOf(caller) });
    await write(e, "create", record, caller);
    return record;
  }

  async function doUpdate(e: EntityDefinition, current: Rec, patch: Rec, caller: Caller, action = "update") {
    const next: Rec = { ...current };
    for (const [name, value] of Object.entries(patch)) {
      const spec = e.attributes?.[name];
      if (!spec) throw invalid(`Unknown attribute: ${where(e, name)}`);
      if (spec.readOnly) throw invalid(`${name} is read-only`);
      if (name === keyOf(e) && String(value) !== String(current[name])) throw invalid(`${name} is the key and cannot change`);
      if (spec.required && blank(value)) throw invalid(`${name} is required`);
      if (spec.type === "reference") await assertReference(spec, value);
      next[name] = value;
    }
    if (action === "update") await checkRules(e, next, e.operations?.update?.rules);
    checkConstraints(e, next);
    features.run(e, "beforeUpdate", { record: next, patch, actor: actorOf(caller) });
    await write(e, action, next, caller);
    return next;
  }

  // A record still referenced by another is not deleted: the reference would point at nothing.
  // (A relationship's Cascade is recorded in the model, not applied here.)
  async function assertUnreferenced(e: EntityDefinition, id: string) {
    for (const other of entities.values()) {
      for (const [attr, spec] of Object.entries(other.attributes || {})) {
        if (spec.type !== "reference" || spec.entity !== e.name) continue;
        const count = (await store.all(other.name)).filter((r) => String(r[attr]) === id).length;
        if (count) throw conflict(`${e.name} ${id} is still referenced by ${count} ${other.name} record${count === 1 ? "" : "s"} (${attr})`);
      }
    }
  }

  async function doDelete(e: EntityDefinition, current: Rec, caller: Caller) {
    const id = String(current[keyOf(e)]);
    await assertUnreferenced(e, id);
    features.run(e, "beforeDelete", { record: current, actor: actorOf(caller) });
    await recordHistory(e, id, "delete", current, caller);
    await store.remove(e.name, id);
    return true;
  }

  async function doTransition(e: EntityDefinition, current: Rec, transitionName: string, caller: Caller) {
    const transition = e.transitions?.[transitionName];
    if (!transition) throw new Error(`Unknown transition: ${where(e, transitionName)}`);
    const state = e.stateAttribute as string;
    if (!transition.from.includes(current[state])) throw invalid(`${transitionName} is not allowed from ${current[state]}`);
    await checkRules(e, current, transition.rules);
    const next: Rec = { ...current, [state]: transition.to };
    checkConstraints(e, next);
    features.run(e, "beforeTransition", { record: next, transition, actor: actorOf(caller) });
    await write(e, "transition", next, caller);
    return next;
  }

  async function doCustom(e: EntityDefinition, operationName: string, current: Rec, args: Rec, caller: Caller) {
    const operation = e.operations[operationName];
    await checkRules(e, current, operation.rules, args);
    const fill = (value: unknown) => value === "$self" ? current[keyOf(e)] : typeof value === "string" && value.startsWith("$") ? args[value.slice(1)] : value;
    const patch = Object.fromEntries(Object.entries(operation.set ?? {}).map(([name, value]) => [name, fill(value)]));
    let result = Object.keys(patch).length ? await doUpdate(e, current, patch, caller) : current;
    if (operation.create) {
      const data = Object.fromEntries(Object.entries(operation.create.data ?? {}).map(([name, value]) => [name, fill(value)]));
      result = await doCreate(entity(operation.create.entity), data, caller);
    }
    return result;
  }

  async function existing(e: EntityDefinition, id: unknown) {
    const record = blank(id) ? undefined : await store.get(e.name, String(id));
    if (!record) throw notFound(`${e.name} ${blank(id) ? "(no id)" : id} not found`);
    return record;
  }

  // ---- the operations a request can run ----

  // A list's filters compare as text, so `?credit=500` and `?active=true` match a number and a boolean.
  async function list(name: string, filters: Rec | undefined, caller: Caller) {
    const e = entity(name);
    authorize(e, "list", caller);
    const rows = await store.all(name);
    if (!filters) return rows;
    return rows.filter((r) => Object.entries(filters).every(([attr, value]) => String(r[attr] ?? "") === String(value)));
  }

  async function get(name: string, id: string, caller: Caller) {
    const e = entity(name);
    const record = await store.get(name, id);
    authorize(e, "get", caller, record);
    if (!record) throw notFound(`${name} ${id} not found`);
    return record;
  }

  async function create(name: string, data: Rec, caller: Caller = SYSTEM) {
    const e = entity(name);
    authorize(e, "create", caller, data);
    return store.transaction(() => doCreate(e, data, caller));
  }

  async function update(name: string, id: string, patch: Rec, caller: Caller = SYSTEM) {
    const e = entity(name);
    return store.transaction(async () => {
      const current = await existing(e, id);
      authorize(e, "update", caller, { ...current, ...patch });
      return doUpdate(e, current, patch, caller);
    });
  }

  async function remove(name: string, id: string, caller: Caller = SYSTEM) {
    const e = entity(name);
    return store.transaction(async () => {
      const current = await existing(e, id);
      authorize(e, "delete", caller, current);
      return doDelete(e, current, caller);
    });
  }

  /** Runs an entity operation by name: create, get, list, update, delete, a transition, a custom
   *  operation, or an App Class method. `args`: `{ id, data, ...values }`. */
  async function run(name: string, operationName: string, args: Rec = {}, caller: Caller = SYSTEM) {
    const e = entity(name);
    const operation = e.operations?.[operationName];
    if (!operation) throw invalid(`Unknown operation: ${where(e, operationName)}`);
    const data = (args.data as Rec) ?? args;
    logLine("engine", `run ${where(e, operationName)}${args.id ? ` id=${args.id}` : ""}`);
    return store.transaction(async () => {
      switch (operation.action) {
        case "create": authorize(e, operationName, caller, data); return doCreate(e, data, caller);
        case "list": authorize(e, operationName, caller); return store.all(name);
        case "get": { const record = await existing(e, args.id); authorize(e, operationName, caller, record); return record; }
        case "update": { const current = await existing(e, args.id); authorize(e, operationName, caller, { ...current, ...data }); return doUpdate(e, current, data, caller); }
        case "delete": { const current = await existing(e, args.id); authorize(e, operationName, caller, current); return doDelete(e, current, caller); }
        case "transition": { const current = await existing(e, args.id); authorize(e, operationName, caller, current); return doTransition(e, current, operation.transition, caller); }
        case "custom": { const current = await existing(e, args.id); authorize(e, operationName, caller, current); return doCustom(e, operationName, current, data, caller); }
        case "method": {
          const current = await existing(e, args.id);
          authorize(e, operationName, caller, current);
          return invokeMethod(e, operation.method, current, { ...data, ...(await resolveNeeds(e, operation.needs, current)) });
        }
        default: throw new Error(`Unsupported operation action: ${operation.action}`);
      }
    });
  }

  /** Runs a use case's steps in order, as one transaction: a failing step undoes the ones before it. */
  async function runUseCase(name: string, input: Rec = {}, caller: Caller = SYSTEM) {
    const useCase = useCases.get(name);
    if (!useCase) throw notFound(`Unknown use case: ${name}`);
    if (!useCase.steps) throw invalid(`"${name}" is a walkthrough: run its entity operations one by one`);
    return store.transaction(async () => {
      const results: { step: number; title: string; result: unknown }[] = [];
      let result: unknown;
      for (const [index, step] of useCase.steps!.entries()) {
        if (!step.invoke) throw new Error(`Use case ${name}, step ${index + 1}: no "invoke"`);
        const { entity: target, operation, arguments: declared = {} } = step.invoke;
        const inputName = target.startsWith("$") ? target.slice(1) : null;
        const entityName = inputName ? useCase.inputs?.[inputName]?.entity : target;
        if (!entityName) throw new Error(`Use case ${name}, step ${index + 1}: input "${inputName}" is not declared`);
        const data = Object.fromEntries(Object.entries(declared).map(([k, v]) => [k, typeof v === "string" && v.startsWith("$") ? input[v.slice(1)] : v]));
        const id = inputName ? input[inputName] : input.id;
        result = await run(entityName, operation, { id, data }, caller);
        results.push({ step: index + 1, title: step.title || operation, result });
      }
      return { useCase: name, outcome: useCase.outcome, result, results };
    });
  }

  async function history(name: string, id: string, caller: Caller) {
    const e = entity(name);
    authorize(e, "get", caller, await store.get(name, id));
    return store.history(name, id);
  }

  // ---- labels ----

  /** A record's business label: its display attribute(s), following a referenced display through
   *  its target (bounded, so a display cycle ends in a label rather than a loop). */
  async function businessLabel(name: string, record: Rec | undefined, depth = 0): Promise<string> {
    if (!record) return "";
    const e = entity(name);
    const fields = ([] as string[]).concat((e.display as string | string[]) || "name");
    if (fields.length > 1) return fields.map((f) => record[f]).filter((v) => !blank(v)).join(" ");
    const field = fields[0], spec = e.attributes?.[field], value = record[field];
    if (spec?.type === "reference" && !blank(value)) {
      if (depth >= MAX_LABEL_DEPTH) return String(value);
      const target = await store.get(spec.entity, String(value));
      return target ? businessLabel(spec.entity, target, depth + 1) : "Unknown";
    }
    if (!blank(value)) return String(value);
    if (!blank(record.name)) return String(record.name);
    // No naming attribute: the first two plain values, "Sale · 2026-01-15".
    return Object.entries(e.attributes || {})
      .filter(([attr, s]) => !s.generated && attr !== keyOf(e) && ["string", "enum", "date", "datetime", "number"].includes(s.type) && !blank(record[attr]))
      .slice(0, 2).map(([attr]) => String(record[attr])).join(" · ");
  }

  /** Each reference on the record, by its target's business label ("Unknown" when it is gone). */
  async function labels(name: string, record: Rec) {
    const e = entity(name), out: Record<string, string> = {};
    for (const [attr, spec] of Object.entries(e.attributes || {})) {
      if (spec.type !== "reference" || blank(record[attr])) continue;
      const target = await store.get(spec.entity, String(record[attr]));
      out[attr] = target ? await businessLabel(spec.entity, target) : "Unknown";
    }
    return out;
  }

  return { entities, useCases, store, list, get, create, update, remove, run, runUseCase, history, labels, businessLabel };
}

export type Engine = ReturnType<typeof createEngine>;
