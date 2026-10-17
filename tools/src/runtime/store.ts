// Runtime import boundary: storage. The JSON store (the default) or the PostgreSQL store, behind the
// same Store interface; the project chooses with MDE_PERSISTENCE in its .env.
export { JsonStore } from "./src/store/json-store.ts";
export { PostgresStore, connectionFrom } from "./src/store/postgres-store.ts";
export type { Store, StoredRecord, HistoryEvent } from "./src/store/json-store.ts";
export { runtimeEnvironmentOf, readEnvFile } from "./src/services/environment.ts";
import { JsonStore } from "./src/store/json-store.ts";
import { PostgresStore, connectionFrom } from "./src/store/postgres-store.ts";

/** The persistence a project asks for (MDE_PERSISTENCE): `json` (the default) or `postgres`. */
export function persistenceMode(environment: Record<string, string | undefined> = process.env) {
  const mode = String(environment.MDE_PERSISTENCE ?? "json").trim().toLowerCase();
  if (mode === "json" || mode === "postgres") return mode;
  if (mode === "sqlite") throw new Error("MDE_PERSISTENCE=sqlite: the SQLite store is not available; use json or postgres.");
  throw new Error("MDE_PERSISTENCE must be json or postgres");
}

/**
 * The store the project asks for: its records in `dataFile` (JSON), or in its own PostgreSQL
 * database (`DATABASE_URL`, or the `DB_*` settings), in the tables and columns its design names.
 */
export function createStore(model: { entities: Map<string, any> }, environment: Record<string, string | undefined>, dataFile: string) {
  return persistenceMode(environment) === "postgres"
    ? new PostgresStore(model, connectionFrom(environment))
    : new JsonStore(model, dataFile);
}
