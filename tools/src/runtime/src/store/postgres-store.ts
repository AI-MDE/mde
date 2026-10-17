// The PostgreSQL store: an application's records in its own database, in the tables and columns its
// design names (the Capability Design's `storage.table` and each attribute's and relationship's
// `column`). It is the same storage as the JSON store's, behind the same `Store` interface, so the
// engine runs alike on either. Storage only, as the JSON store: no rules, references, or
// authorization.
//
// The database is the application's: its migrations create the tables, and its seed loads them. The
// store neither creates nor seeds an entity's table. It writes only the columns the table has, so a
// model attribute with no column of its own (one a Feature adds and the migrations do not) is not
// stored. History, kept only when an entity's audit trail asks for it, goes to `mde_history`, which
// the store creates the first time it needs it.
//
// A transaction is one database transaction on one connection; a nested one is a savepoint, so its
// failure undoes only its own changes. Records come out with attribute names and the application's
// values: dates as `YYYY-MM-DD`, times as ISO strings, numbers as numbers.
import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";
import type { Store, StoredRecord, HistoryEvent, PutOptions } from "./json-store.ts";
import { staleWrite } from "./json-store.ts";

type Attribute = { type?: string; column?: string; entity?: string };
type Entity = { name: string; key?: string; attributes?: Record<string, Attribute>; design?: { storage?: { table?: string } } };
type Mapping = { table: string; key: string; keyColumn: string; toColumn: Map<string, string>; toAttribute: Map<string, string>; numbers: Set<string> };

const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const quote = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;

// Dates and times as text, as the application writes them: a DATE is `YYYY-MM-DD`, not a Date at
// local midnight; a TIMESTAMP an ISO string.
pg.types.setTypeParser(1082, (value: string) => value);
pg.types.setTypeParser(1114, (value: string) => new Date(value + "Z").toISOString());
pg.types.setTypeParser(1184, (value: string) => new Date(value).toISOString());

/** How to reach the database: DATABASE_URL, or DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD. */
export function connectionFrom(environment: Record<string, string | undefined>): pg.PoolConfig {
  if (environment.DATABASE_URL) return { connectionString: environment.DATABASE_URL };
  if (!environment.DB_NAME) throw new Error("MDE_PERSISTENCE=postgres needs DATABASE_URL, or DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD, in the project's .env");
  return { host: environment.DB_HOST || "127.0.0.1", port: Number(environment.DB_PORT || 5432), database: environment.DB_NAME, user: environment.DB_USER, password: environment.DB_PASSWORD, connectionTimeoutMillis: 5000 };
}

export class PostgresStore implements Store {
  private readonly pool: pg.Pool;
  private readonly mappings = new Map<string, Mapping>();
  private readonly current = new AsyncLocalStorage<{ client: pg.PoolClient; depth: number }>();
  private ready: Promise<void> | undefined;
  private historyReady: Promise<unknown> | undefined;

  constructor({ entities }: { entities: Map<string, Entity> }, connection: pg.PoolConfig) {
    this.pool = new pg.Pool({ ...connection, max: 5 });
    for (const [name, entity] of entities) {
      const key = entity.key || "id";
      const toColumn = new Map(Object.entries(entity.attributes || {}).map(([a, spec]) => [a, spec.column || snake(a)]));
      const numbers = new Set(Object.entries(entity.attributes || {}).filter(([, spec]) => spec.type === "number").map(([a]) => a));
      this.mappings.set(name, { table: entity.design?.storage?.table || `${snake(name)}s`, key, keyColumn: toColumn.get(key) || snake(key), toColumn, toAttribute: new Map(), numbers });
    }
  }

  /** Reads which columns each table has; an entity whose table is missing is an error, naming it. */
  private prepare() {
    return this.ready ??= (async () => {
      const { rows } = await this.pool.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()");
      const columns = new Map<string, Set<string>>();
      for (const r of rows) (columns.get(r.table_name) ?? columns.set(r.table_name, new Set()).get(r.table_name)!).add(r.column_name);
      const missing: string[] = [];
      for (const [name, m] of this.mappings) {
        const has = columns.get(m.table);
        if (!has) { missing.push(`${name} (table ${m.table})`); continue; }
        for (const [attribute, column] of [...m.toColumn]) if (!has.has(column)) m.toColumn.delete(attribute);
        for (const [attribute, column] of m.toColumn) m.toAttribute.set(column, attribute);
      }
      if (missing.length) throw new Error(`The database has no table for ${missing.join(", ")}: run the application's migrations`);
    })();
  }

  /** The database is the application's; the runtime never seeds it. */
  load(): boolean { return true; }

  private async query(sql: string, values: unknown[] = []) {
    await this.prepare();
    return (this.current.getStore()?.client ?? this.pool).query(sql, values);
  }

  private mapping(entity: string) {
    const m = this.mappings.get(entity);
    if (!m) throw new Error(`Unknown entity: ${entity}`);
    return m;
  }

  private toRecord(m: Mapping, row: Record<string, unknown>): StoredRecord {
    const record: StoredRecord = {};
    for (const [column, value] of Object.entries(row)) {
      const attribute = m.toAttribute.get(column);
      if (!attribute) continue;
      record[attribute] = value != null && m.numbers.has(attribute) ? Number(value) : value instanceof Date ? value.toISOString() : value;
    }
    return record;
  }

  async get(entity: string, id: string) {
    const m = this.mapping(entity);
    const { rows } = await this.query(`SELECT * FROM ${quote(m.table)} WHERE ${quote(m.keyColumn)} = $1`, [id]);
    return rows[0] ? this.toRecord(m, rows[0]) : undefined;
  }

  async all(entity: string) {
    const m = this.mapping(entity);
    const { rows } = await this.query(`SELECT * FROM ${quote(m.table)} ORDER BY ${quote(m.keyColumn)}`);
    return rows.map((row) => this.toRecord(m, row));
  }

  // Inserts the record, or replaces it: each column the table has takes the record's value. With
  // `expect` (optimistic concurrency), it is one statement, UPDATE ... WHERE <key> = $id AND
  // <version> = $read: when no row matches, someone else wrote first, and it is a conflict.
  async put(entity: string, id: string, record: StoredRecord, { expect }: PutOptions = {}) {
    const m = this.mapping(entity);
    await this.prepare();
    const pairs = [...m.toColumn].map(([attribute, column]) => [column, attribute === m.key ? id : record[attribute] ?? null] as const);
    if (expect) {
      const versionColumn = m.toColumn.get(expect.attribute);
      if (!versionColumn) throw new Error(`${entity}: optimistic concurrency needs a ${expect.attribute} column in ${m.table}; add it in the design's extra and a migration`);
      const changes = pairs.filter(([c]) => c !== m.keyColumn);
      const sets = changes.map(([c], i) => `${quote(c)} = $${i + 3}`).join(", ");
      const { rowCount } = await this.query(`UPDATE ${quote(m.table)} SET ${sets} WHERE ${quote(m.keyColumn)} = $1 AND ${quote(versionColumn)} = $2`, [id, expect.value, ...changes.map(([, v]) => v)]);
      if (!rowCount) throw staleWrite();
      return;
    }
    const columns = pairs.map(([c]) => quote(c)).join(", ");
    const placeholders = pairs.map((_, i) => `$${i + 1}`).join(", ");
    const updates = pairs.filter(([c]) => c !== m.keyColumn).map(([c]) => `${quote(c)} = EXCLUDED.${quote(c)}`).join(", ");
    await this.query(`INSERT INTO ${quote(m.table)} (${columns}) VALUES (${placeholders}) ON CONFLICT (${quote(m.keyColumn)}) DO ${updates ? `UPDATE SET ${updates}` : "NOTHING"}`, pairs.map(([, v]) => v));
  }

  async remove(entity: string, id: string) {
    const m = this.mapping(entity);
    const { rowCount } = await this.query(`DELETE FROM ${quote(m.table)} WHERE ${quote(m.keyColumn)} = $1`, [id]);
    return (rowCount ?? 0) > 0;
  }

  private history_() {
    return this.historyReady ??= this.pool.query(`CREATE TABLE IF NOT EXISTS mde_history (entity text NOT NULL, record_id text NOT NULL, at timestamptz NOT NULL, action text NOT NULL, actor text NOT NULL, record jsonb NOT NULL)`);
  }

  async history(entity: string, id: string) {
    await this.history_();
    const { rows } = await this.query("SELECT action, at, actor, record FROM mde_history WHERE entity = $1 AND record_id = $2 ORDER BY at", [entity, id]);
    return rows.map((r) => ({ action: r.action, at: new Date(r.at).toISOString(), actor: r.actor, record: r.record })) as HistoryEvent[];
  }

  async appendHistory(entity: string, id: string, event: HistoryEvent) {
    await this.history_();
    await this.query("INSERT INTO mde_history (entity, record_id, at, action, actor, record) VALUES ($1, $2, $3, $4, $5, $6)", [entity, id, event.at, event.action, event.actor, JSON.stringify(event.record)]);
  }

  async transaction<T>(work: () => Promise<T>): Promise<T> {
    await this.prepare();
    const outer = this.current.getStore();
    if (outer) {
      const savepoint = `sp_${++outer.depth}`;
      await outer.client.query(`SAVEPOINT ${savepoint}`);
      try { const result = await work(); await outer.client.query(`RELEASE SAVEPOINT ${savepoint}`); return result; }
      catch (error) { await outer.client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`); throw error; }
    }
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await this.current.run({ client, depth: 0 }, work);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async close() { await this.pool.end(); }
}
