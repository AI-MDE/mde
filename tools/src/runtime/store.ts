// Runtime import boundary: storage. The JSON store now; an SQL store (PostgreSQL or SQLite)
// later, behind the same Store interface.
export { JsonStore } from "./src/store/json-store.ts";
export type { Store, StoredRecord, HistoryEvent } from "./src/store/json-store.ts";

/** The persistence a project asks for (MDE_PERSISTENCE). Only JSON is available until the SQL store returns. */
export function persistenceMode(environment: Record<string, string | undefined> = process.env) {
  const mode = String(environment.MDE_PERSISTENCE ?? "json").trim().toLowerCase();
  if (mode === "json") return mode;
  if (mode === "postgres" || mode === "sqlite") throw new Error(`MDE_PERSISTENCE=${mode}: the SQL store is not available yet; the runtime stores data as JSON (remove MDE_PERSISTENCE).`);
  throw new Error(`MDE_PERSISTENCE must be json`);
}
