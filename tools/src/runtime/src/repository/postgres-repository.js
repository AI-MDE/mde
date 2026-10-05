import pg from "pg";
import { randomUUID } from "node:crypto";
import { MemoryStore, conditionHolds } from "./memory-repository.js";
import { featureRegistry } from "../features/FeatureRegistry.ts";
import { logLine } from "../services/logging.js";

const { Pool } = pg;
const quoteIdentifier = value => `"${String(value).replaceAll('"', '""')}"`;
const snakeCase = value => String(value).replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase();

// How deep a reference→display-field chain may recurse when resolving a label (e.g. an
// EmployeeAssignment displays its Employee, which displays its own name — two hops). Guards
// against a malformed model creating a display-field cycle.
const MAX_LABEL_DEPTH = 3;

/**
 * PostgreSQL persistence adapter with the same semantic operation surface as MemoryStore, but
 * fully SQL-backed: no in-memory cache as source of truth for either reads or writes. Every
 * read/write issues real Postgres queries; reference labels are resolved via real SQL JOINs.
 */
export class PostgresStore extends MemoryStore {
  constructor(entities, pool, schema = "mdex") {
    super(entities); // sets this.entities; this.data/this.historyData are unused
    this.pool = pool;
    this.schema = schema;
    this.postgresVersion = "";
    this.lastSql = "";
    this.lastSqlAt = null;
  }

  /** @param {Map} entities @param {{ connectionString?: string, schema?: string }} options */
  static async connect(entities, { connectionString, schema = "mdex" } = {}) {
    if (!connectionString) throw new Error("DATABASE_URL is required for PostgreSQL persistence.");
    const pool = new Pool({ connectionString });
    const store = new PostgresStore(entities, pool, schema);
    try {
      const version = await pool.query("SHOW server_version");
      store.postgresVersion = version.rows[0]?.server_version ?? "Unknown";
      await pool.query("SELECT 1");
    } catch (error) { await pool.end(); throw error; }
    return store;
  }

  async close() { await this.pool.end(); }

  status() { return { mode: "postgres", version: this.postgresVersion, lastSql: this.lastSql, lastSqlAt: this.lastSqlAt }; }

  // ---- top-level dispatcher ----

  async execute(entityName, operationName, args = {}, tx) {
    const entity = this.#entity(entityName), operation = entity?.operations?.[operationName];
    if (!operation) throw new Error(`Unknown operation: ${entityName}.${operationName}`);
    logLine("store", `execute ${entityName}.${operationName}${args.id ? ` id=${args.id}` : ""}`);
    try {
      const result = await this.#dispatch(entityName, operationName, operation, args, tx?.client);
      logLine("store", `execute ${entityName}.${operationName} ok`);
      return result;
    } catch (error) {
      logLine("store", `execute ${entityName}.${operationName} failed: ${error.message}`);
      throw error;
    }
  }

  #dispatch(entityName, operationName, operation, args, client) {
    switch (operation.action) {
      case "create": return this.create(entityName, args.data ?? args, args.actor, client);
      case "get": return this.get(entityName, args.id, client);
      case "list": return this.list(entityName, args.where, client);
      case "update": return this.update(entityName, args.id, args.data ?? {}, args.actor, client);
      case "delete": return this.delete(entityName, args.id, args.actor, client);
      case "custom": return this.custom(entityName, operationName, args.id, args.data ?? args, args.actor, client);
      case "transition": return this.transition(entityName, args.id, operation.transition, args.actor, client);
      case "method": return this.method(entityName, operationName, args.id, args.data ?? args, args.actor, client);
      default: throw new Error(`Unsupported operation action: ${operation.action}`);
    }
  }

  // A caller-visible transaction boundary spanning multiple execute() calls (Process's job),
  // distinct from the per-call BEGIN/COMMIT/ROLLBACK each execute() already does on its own
  // when no client is passed in. Acquires one client and opens one SQL transaction; every
  // execute() call given this handle joins it instead of opening its own (see the `owned` guard
  // in create/update/delete/method/custom/transition above), so rollbackTransaction() undoes
  // every step's writes together.
  async beginTransaction() {
    const client = await this.pool.connect();
    await client.query("BEGIN");
    return { client };
  }
  async commitTransaction(tx) { await tx.client.query("COMMIT"); tx.client.release(); }
  async rollbackTransaction(tx) { await tx.client.query("ROLLBACK"); tx.client.release(); }

  // ---- reads ----

  async get(entityName, id, client = this.pool) {
    const entity = this.#entity(entityName);
    if (id == null) return undefined;
    const result = await this.#query(client, `SELECT * FROM ${this.#table(entityName)} WHERE ${this.#keyColumn(entity)} = $1`, [id]);
    return result.rows[0] ? this.#recordFromRow(entity, result.rows[0]) : undefined;
  }

  async list(entityName, where, client = this.pool) {
    const entity = this.#entity(entityName);
    const entries = where ? Object.entries(where) : [];
    const clause = entries.length ? ` WHERE ${entries.map(([k], i) => `e.${quoteIdentifier(snakeCase(k))} = $${i + 1}`).join(" AND ")}` : "";
    const { joins, columns } = this.#buildLabelJoins(entity);
    const labelSelect = Object.entries(columns).map(([name, column]) => `, ${column} AS ${quoteIdentifier(name + "__label")}`).join("");
    const result = await this.#query(client, `SELECT e.*${labelSelect} FROM ${this.#table(entityName)} e ${joins.join(" ")}${clause}`, entries.map(([, v]) => v));
    return result.rows.map(row => this.#recordFromRow(entity, row, columns));
  }

  async related(entityName, id, attributeName, client = this.pool) {
    const entity = this.#entity(entityName);
    const spec = entity.attributes[attributeName];
    if (!spec || spec.type !== "reference") throw new Error(`Not a reference: ${entityName}.${attributeName}`);
    const record = await this.get(entityName, id, client);
    if (!record) return undefined;
    return this.get(spec.entity, record[attributeName], client);
  }

  async history(entityName, id, client = this.pool) {
    this.#entity(entityName);
    const result = await this.#query(client, `SELECT action, recorded_at, actor, record FROM ${this.#qualified("entity_history")} WHERE entity_name = $1 AND record_id = $2 ORDER BY recorded_at, history_id`, [entityName, id]);
    return result.rows.map(row => ({ action: row.action, at: this.#iso(row.recorded_at), actor: row.actor, record: row.record }));
  }

  // ---- label resolution: real SQL JOINs, not per-row in-memory lookups ----

  // Builds one LEFT JOIN per reference attribute on `entity`, extending the chain a second hop
  // for any reference whose target's own `display` field is itself a reference (the recursive-
  // display case — e.g. EmployeeAssignment.employee's label is Employee's own business label,
  // which is Employee.name). Capped at MAX_LABEL_DEPTH hops to guard against a display cycle.
  #buildLabelJoins(entity) {
    const joins = [];
    let aliasCount = 0;
    const nextAlias = () => `t${aliasCount++}`;

    const chainFor = (fromAlias, sourceEntity, field, depth) => {
      const spec = sourceEntity.attributes[field];
      if (spec?.type !== "reference" || depth >= MAX_LABEL_DEPTH) return { column: null };
      const target = this.entities.get(spec.entity);
      if (!target) return { column: null };
      const alias = nextAlias();
      joins.push(`LEFT JOIN ${this.#table(spec.entity)} ${alias} ON ${fromAlias}.${quoteIdentifier(snakeCase(field))} = ${alias}.${this.#keyColumn(target)}`);
      const targetDisplayField = [].concat(target.display || "name")[0];
      const targetDisplaySpec = target.attributes[targetDisplayField];
      if (targetDisplaySpec?.type === "reference") {
        const deeper = chainFor(alias, target, targetDisplayField, depth + 1);
        if (deeper.column) return deeper;
        return { column: `${alias}.${quoteIdentifier(snakeCase(targetDisplayField))}` };
      }
      return { column: `${alias}.${quoteIdentifier(snakeCase(targetDisplayField))}` };
    };

    const columns = {};
    for (const [name, spec] of Object.entries(entity.attributes)) {
      if (spec.type !== "reference") continue;
      const { column } = chainFor("e", entity, name, 0);
      if (column) columns[name] = column;
    }
    return { joins, columns };
  }

  async resolveLabels(entityName, record, client = this.pool) {
    const entity = this.#entity(entityName), labels = {};
    if (!record) return labels;
    const referenceFields = Object.entries(entity.attributes).filter(([name, spec]) => spec.type === "reference" && record[name]);
    if (!referenceFields.length) return labels;

    const { joins, columns } = this.#buildLabelJoins(entity);
    if (!Object.keys(columns).length) { for (const [name] of referenceFields) labels[name] = "Unknown"; return labels; }

    const selectList = Object.entries(columns).map(([name, column]) => `${column} AS ${quoteIdentifier(name + "__label")}`).join(", ");
    const sql = `SELECT ${selectList} FROM ${this.#table(entityName)} e ${joins.join(" ")} WHERE e.${this.#keyColumn(entity)} = $1`;
    const result = await this.#query(client, sql, [record[entity.key]]);
    const row = result.rows[0] || {};
    for (const [name] of referenceFields) labels[name] = row[name + "__label"] ?? "Unknown";
    return labels;
  }

  async businessLabel(entityName, record, client = this.pool, depth = 0) {
    const entity = this.#entity(entityName);
    const field = [].concat(entity.display || "name")[0], spec = entity.attributes[field], value = record?.[field];
    if (spec?.type === "reference" && value) {
      if (depth >= MAX_LABEL_DEPTH) return "Unknown";
      const target = await this.get(spec.entity, value, client);
      return target ? this.businessLabel(spec.entity, target, client, depth + 1) : "Unknown";
    }
    return value || record?.name || "";
  }

  // ---- writes ----

  async create(entityName, input, actor = "System", client) {
    const entity = this.#entity(entityName);
    const owned = !client;
    client = client ?? await this.pool.connect();
    try {
      if (owned) await client.query("BEGIN");
      const record = {};
      for (const [name, spec] of Object.entries(entity.attributes)) {
        let value = input[name];
        if (value == null && spec.default != null) value = spec.default;
        if (spec.generated && spec.type === "uuid" && value == null) value = randomUUID();
        if (spec.required && (value == null || value === "")) throw new Error(`${name} is required`);
        if (value != null) record[name] = value;
      }
      const key = record[entity.key];
      if (!key) throw new Error(`Missing key ${entity.key}`);
      featureRegistry.run(entity, "beforeCreate", { record, input, actor });
      const columns = Object.keys(record).map(name => quoteIdentifier(snakeCase(name)));
      const values = Object.values(record);
      const sql = `INSERT INTO ${this.#table(entityName)} (${columns.join(", ")}) VALUES (${values.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`;
      let result;
      try { result = await this.#query(client, sql, values); }
      catch (error) { throw this.#translateSqlError(error); }
      const saved = this.#recordFromRow(entity, result.rows[0]);
      await this.#recordHistory(client, entity, entityName, key, "create", saved, actor);
      if (owned) await client.query("COMMIT");
      return saved;
    } catch (error) {
      if (owned) await client.query("ROLLBACK");
      throw error;
    } finally { if (owned) client.release(); }
  }

  async update(entityName, id, patch, actor = "System", client, historyAction = "update") {
    const entity = this.#entity(entityName);
    const owned = !client;
    client = client ?? await this.pool.connect();
    try {
      if (owned) await client.query("BEGIN");
      const current = await this.get(entityName, id, client);
      if (!current) { if (owned) await client.query("ROLLBACK"); return undefined; }
      const next = { ...current };
      for (const [name, value] of Object.entries(patch)) {
        const spec = entity.attributes[name];
        if (!spec) throw new Error(`Unknown attribute: ${entityName}.${name}`);
        if (spec.readOnly) throw new Error(`${name} is read-only`);
        next[name] = value;
      }
      await this._checkConstraints(entity, next, client);
      featureRegistry.run(entity, "beforeUpdate", { record: next, patch, actor });
      const changedNames = [...new Set([
        ...Object.keys(patch),
        ...Object.keys(entity.attributes).filter(n => entity.attributes[n].source?.type === "feature"),
      ])].filter(n => next[n] !== undefined);
      const columns = changedNames.map(n => quoteIdentifier(snakeCase(n)));
      const values = changedNames.map(n => next[n]);
      const sql = `UPDATE ${this.#table(entityName)} SET ${columns.map((c, i) => `${c} = $${i + 1}`).join(", ")} WHERE ${this.#keyColumn(entity)} = $${columns.length + 1} RETURNING *`;
      let result;
      try { result = await this.#query(client, sql, [...values, id]); }
      catch (error) { throw this.#translateSqlError(error); }
      const saved = this.#recordFromRow(entity, result.rows[0]);
      await this.#recordHistory(client, entity, entityName, id, historyAction, saved, actor);
      if (owned) await client.query("COMMIT");
      return saved;
    } catch (error) {
      if (owned) await client.query("ROLLBACK");
      throw error;
    } finally { if (owned) client.release(); }
  }

  async method(entityName, operationName, id, args = {}, actor = "System", client = this.pool) {
    const entity = this.#entity(entityName), operation = entity.operations[operationName];
    const current = await this.get(entityName, id, client);
    if (!current) return undefined;
    return this._invokeMethod(entity, operation.method, current, { ...args, ...(await this._resolveNeeds(entity, operation.needs, current, client)) });
  }

  async _resolveNeeds(entity, needs, record, client = this.pool) {
    const resolved = {};
    for (const name of needs ?? []) {
      const relationship = entity.relationships?.[name];
      if (!relationship) throw new Error(`Unknown relationship: ${entity.name}.${name}`);
      resolved[name] = await this.list(relationship.entity, { [relationship.foreignKey]: record[entity.key] }, client);
    }
    return resolved;
  }

  async _runRuleMethod(entity, name, rule, record, extraArgs = {}, client = this.pool) {
    const args = { ...extraArgs, ...(await this._resolveNeeds(entity, rule.needs, record, client)) };
    const outcome = this._invokeMethod(entity, rule.method, record, args);
    const passed = typeof outcome === "boolean" ? outcome : outcome?.passed;
    if (!passed) throw new Error(outcome?.message || rule.message || rule.description || name);
  }

  async _checkRules(entity, record, names = [], extraArgs = {}, client = this.pool) {
    for (const name of names) {
      const rule = entity.rules?.[name];
      if (!rule) throw new Error(`Unknown rule: ${entity.name}.${name}`);
      const kind = rule.kind ?? (rule.forbid ? "constraint" : "precondition");
      if (kind === "method") { await this._runRuleMethod(entity, name, rule, record, extraArgs, client); continue; }
      if (kind !== "precondition") throw new Error(`Rule ${entity.name}.${name} is not a precondition`);
      if (rule.when && !this._whenHolds(entity, name, rule.when, record)) throw new Error(rule.message || rule.description || name);
    }
  }

  async _checkConstraints(entity, record, client = this.pool) {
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

  async delete(entityName, id, actor = "System", client) {
    const entity = this.#entity(entityName);
    const owned = !client;
    client = client ?? await this.pool.connect();
    try {
      if (owned) await client.query("BEGIN");
      const current = await this.get(entityName, id, client);
      if (current) await this.#recordHistory(client, entity, entityName, id, "delete", current, actor);
      let result;
      try { result = await this.#query(client, `DELETE FROM ${this.#table(entityName)} WHERE ${this.#keyColumn(entity)} = $1`, [id]); }
      catch (error) { throw this.#translateSqlError(error); }
      if (owned) await client.query("COMMIT");
      return result.rowCount > 0;
    } catch (error) {
      if (owned) await client.query("ROLLBACK");
      throw error;
    } finally { if (owned) client.release(); }
  }

  async custom(entityName, operationName, id, args = {}, actor = "System", client) {
    const entity = this.#entity(entityName), operation = entity.operations[operationName];
    const owned = !client;
    if (owned) client = await this.pool.connect();
    try {
      if (owned) await client.query("BEGIN");
      const current = await this.get(entityName, id, client);
      if (!current) { if (owned) await client.query("ROLLBACK"); return undefined; }
      await this._checkRules(entity, current, operation.rules, args, client);
      const patch = {};
      for (const [name, value] of Object.entries(operation.set ?? {})) patch[name] = typeof value === "string" && value.startsWith("$") ? args[value.slice(1)] : value;
      let result = Object.keys(patch).length ? await this.update(entityName, id, patch, actor, client) : current;
      if (operation.create) {
        const data = {};
        for (const [name, value] of Object.entries(operation.create.data ?? {})) data[name] = value === "$self" ? id : (typeof value === "string" && value.startsWith("$") ? args[value.slice(1)] : value);
        result = await this.create(operation.create.entity, data, actor, client);
      }
      if (owned) await client.query("COMMIT");
      return result;
    } catch (error) {
      if (owned) await client.query("ROLLBACK");
      throw error;
    } finally { if (owned) client.release(); }
  }

  async transition(entityName, id, transitionName, actor = "System", client) {
    const entity = this.#entity(entityName), transition = entity.transitions?.[transitionName];
    if (!transition) throw new Error(`Unknown transition: ${entityName}.${transitionName}`);
    const owned = !client;
    if (owned) client = await this.pool.connect();
    try {
      if (owned) await client.query("BEGIN");
      const current = await this.get(entityName, id, client);
      if (!current) { if (owned) await client.query("ROLLBACK"); return undefined; }
      const stateName = entity.stateAttribute;
      if (!transition.from.includes(current[stateName])) throw new Error(`Transition ${transitionName} is not allowed from ${current[stateName]}`);
      await this._checkRules(entity, current, transition.rules, {}, client);
      const next = { ...current, [stateName]: transition.to };
      await this._checkConstraints(entity, next, client);
      const saved = await this.update(entityName, id, { [stateName]: transition.to }, actor, client, "transition");
      if (owned) await client.query("COMMIT");
      return saved;
    } catch (error) {
      if (owned) await client.query("ROLLBACK");
      throw error;
    } finally { if (owned) client.release(); }
  }

  async #recordHistory(client, entity, entityName, id, action, record, actor) {
    const historyMode = entity.features?.audit?.enabled !== false ? entity.features?.audit?.history : undefined;
    if (!historyMode || historyMode === "none" || !id) return;
    await this.#query(client, `INSERT INTO ${this.#qualified("entity_history")} (entity_name, record_id, action, actor, record) VALUES ($1, $2, $3, $4, $5)`, [entityName, id, action, actor, JSON.stringify(record)]);
  }

  // ---- error translation: friendly messages instead of raw pg errors ----

  #translateSqlError(error) {
    if (error.code === "23503") return new Error(`Reference not found${error.constraint ? ` (violates ${error.constraint})` : ""}`);
    if (error.code === "23505") return new Error(`Duplicate value${error.constraint ? ` (violates ${error.constraint})` : ""}`);
    if (error.code === "23502") return new Error(`${error.column || "A required field"} cannot be empty`);
    return error;
  }

  // ---- row <-> record coercion ----

  #recordFromRow(entity, row, labelColumns) {
    const record = {};
    for (const [name, spec] of Object.entries(entity.attributes)) {
      const value = row[snakeCase(name)];
      if (value == null) continue;
      record[name] = spec.type === "number" ? Number(value) : spec.type === "datetime" ? this.#iso(value) : String(value);
    }
    if (labelColumns) {
      const labels = {};
      for (const [name] of Object.entries(entity.attributes).filter(([n, spec]) => spec.type === "reference" && record[n])) {
        labels[name] = name in labelColumns ? (row[name + "__label"] ?? "Unknown") : "Unknown";
      }
      record._labels = labels;
    }
    return record;
  }

  #iso(value) { return value instanceof Date ? value.toISOString() : String(value); }

  #query(target, text, values = []) {
    this.lastSql = text.replace(/\s+/g, " ").trim();
    this.lastSqlAt = new Date().toISOString();
    logLine("postgres", this.lastSql);
    return target.query(text, values);
  }

  #qualified(name) { return `${quoteIdentifier(this.schema)}.${quoteIdentifier(name)}`; }
  #table(entityName) { return this.#qualified(snakeCase(entityName)); }
  #keyColumn(entity) { return quoteIdentifier(snakeCase(entity.key)); }
  #entity(name) {
    const entity = this.entities.get(name);
    if (!entity) throw new Error(`Unknown entity: ${name}`);
    return entity;
  }
}
