// The JSON store: an application's records in memory, persisted to one JSON file (app/data/data.json)
// after every committed change. Storage only: it knows nothing of rules, references, or
// authorization, which are the engine's (see ../engine/engine.ts). Records go in and come out as
// copies, so nothing outside can change stored state by mutating an object it was given.
//
// The storage interface the engine uses is the `Store` type below; an SQL store implements the
// same methods later.
import fs from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { conflict } from "../engine/errors.ts";

export type StoredRecord = Record<string, unknown>;
export type HistoryEvent = { action: string; at: string; actor: string; record: StoredRecord };
export type PutOptions = { expect?: { attribute: string; value: unknown } };
export const staleWrite = () => conflict("This record was changed by someone else since you read it: refresh it and try again.");

export interface Store {
  get(entity: string, id: string): StoredRecord | undefined | Promise<StoredRecord | undefined>;
  all(entity: string): StoredRecord[] | Promise<StoredRecord[]>;
  /**
   * Stores the record. With `expect`, only if the stored record's attribute still has that value
   * (optimistic concurrency: the version the writer read); otherwise it is a conflict, and nothing
   * is written. The comparison and the write are one step.
   */
  put(entity: string, id: string, record: StoredRecord, options?: PutOptions): void | Promise<void>;
  remove(entity: string, id: string): boolean | Promise<boolean>;
  history(entity: string, id: string): HistoryEvent[] | Promise<HistoryEvent[]>;
  appendHistory(entity: string, id: string, event: HistoryEvent): void | Promise<void>;
  /** Runs `work` as one unit: if it throws, every change it made is undone. Nested calls join the outer one. */
  transaction<T>(work: () => Promise<T>): Promise<T>;
}

type Snapshot = { type?: string; records?: Record<string, StoredRecord[]>; history?: Record<string, Record<string, HistoryEvent[]>> };
type Model = { entities: Map<string, { key?: string }> };

export class JsonStore implements Store {
  private readonly keys: Map<string, string>;
  private data = new Map<string, Map<string, StoredRecord>>();
  private historyData = new Map<string, Map<string, HistoryEvent[]>>();
  // Whether the running code is inside a transaction, and the one before the next to run.
  private readonly inside = new AsyncLocalStorage<boolean>();
  private queue: Promise<unknown> = Promise.resolve();
  readonly file: string | null;

  /** `file`: where the data is persisted; none keeps it in memory only (tests). */
  constructor({ entities }: Model, file: string | null = null) {
    this.keys = new Map([...entities].map(([name, entity]) => [name, entity.key || "id"]));
    for (const name of this.keys.keys()) { this.data.set(name, new Map()); this.historyData.set(name, new Map()); }
    this.file = file;
  }

  /** Whether the data file exists and was read (when not, the caller loads the seed). */
  load(): boolean {
    if (!this.file || !fs.existsSync(this.file)) return false;
    this.hydrate(JSON.parse(fs.readFileSync(this.file, "utf8")));
    return true;
  }

  get(entity: string, id: string) {
    const record = this.table(entity).get(String(id));
    return record ? structuredClone(record) : undefined;
  }

  all(entity: string) { return [...this.table(entity).values()].map((r) => structuredClone(r)); }

  put(entity: string, id: string, record: StoredRecord, { expect }: PutOptions = {}) {
    const table = this.table(entity);
    if (expect && String(table.get(String(id))?.[expect.attribute] ?? "") !== String(expect.value ?? "")) throw staleWrite();
    table.set(String(id), structuredClone(record));
  }

  remove(entity: string, id: string) { return this.table(entity).delete(String(id)); }

  history(entity: string, id: string) { return structuredClone(this.historyData.get(entity)?.get(String(id)) ?? []); }

  appendHistory(entity: string, id: string, event: HistoryEvent) {
    const byId = this.historyData.get(entity);
    if (!byId) throw new Error(`Unknown entity: ${entity}`);
    const events = byId.get(String(id)) ?? [];
    events.push(structuredClone(event));
    byId.set(String(id), events);
  }

  // A transaction keeps a copy of everything as it was; an error restores it. A nested transaction
  // is a savepoint: its own failure undoes its own changes even when an outer caller catches the
  // error and goes on (the seed skips a refused record). Only the outermost transaction persists,
  // once, when it commits.
  //
  // Transactions run one at a time: a request's transaction waits for the one before it, so two
  // requests never interleave their reads and writes, and one's rollback never undoes the other's
  // committed change. A transaction inside another (in the same call chain) joins it as a savepoint.
  async transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.inside.getStore()) return this.savepoint(work);
    const run = this.queue.then(() => this.inside.run(true, () => this.savepoint(work, true)));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async savepoint<T>(work: () => Promise<T>, outermost = false): Promise<T> {
    const before = this.snapshot();
    try {
      const result = await work();
      if (outermost) this.save();
      return result;
    } catch (error) {
      this.hydrate(before);
      throw error;
    }
  }

  snapshot(): Snapshot {
    return structuredClone({
      type: "data",
      records: Object.fromEntries([...this.data].map(([name, records]) => [name, [...records.values()]])),
      history: Object.fromEntries([...this.historyData].map(([name, byId]) => [name, Object.fromEntries(byId)])),
    });
  }

  // Replaces each entity's records entirely (a rollback must not keep a record created since).
  // Data for an entity the model no longer declares is skipped with a warning, not fatal.
  hydrate(snapshot: Snapshot) {
    for (const [name, records] of Object.entries(snapshot.records || {})) {
      const key = this.keys.get(name);
      if (!key) { console.warn(`[json-store] skipping data for unknown entity "${name}" (${records.length} record(s))`); continue; }
      const table = this.table(name);
      table.clear();
      for (const record of records) {
        const id = record[key];
        if (id == null || id === "") throw new Error(`A stored ${name} record has no ${key}`);
        table.set(String(id), structuredClone(record));
      }
    }
    for (const [name, byId] of Object.entries(snapshot.history || {})) {
      const target = this.historyData.get(name);
      if (!target) { console.warn(`[json-store] skipping history for unknown entity "${name}"`); continue; }
      target.clear();
      for (const [id, events] of Object.entries(byId)) target.set(id, structuredClone(events));
    }
  }

  // Written to a temporary file and renamed into place, so a crash mid-write never leaves a
  // half-written data file.
  save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.snapshot(), null, 2));
    fs.renameSync(temporary, this.file);
  }

  private table(entity: string) {
    const table = this.data.get(entity);
    if (!table) throw new Error(`Unknown entity: ${entity}`);
    return table;
  }
}
