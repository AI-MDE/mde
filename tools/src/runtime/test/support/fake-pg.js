// A hand-rolled fake for the subset of the `pg` Pool/Client API PostgresStore actually uses
// (pool.query, pool.connect -> client.query/.release, pool.end), so SQL-building and
// transaction-sequencing logic can be unit-tested without a live database. Consistent with
// this repo's "no frameworks" convention — no mocking library, just enough surface to script
// responses by matching a substring of the issued SQL.

/**
 * @param {Record<string, (values: any[]) => {rows: any[], rowCount?: number} | Error>} script
 *   Maps a substring of the (whitespace-collapsed) SQL text to a function producing either a
 *   `{rows, rowCount}` result or an Error to throw. The first matching key wins.
 */
export function createFakePool(script = {}) {
  const log = [];
  function resolveQuery(text, values) {
    const trimmed = text.replace(/\s+/g, " ").trim();
    log.push({ text: trimmed, values });
    if (/^BEGIN$/.test(trimmed) || /^COMMIT$/.test(trimmed) || /^ROLLBACK$/.test(trimmed)) return { rows: [], rowCount: 0 };
    const key = Object.keys(script).find(pattern => trimmed.includes(pattern));
    if (!key) throw new Error(`Fake pg: no scripted response for: ${trimmed}`);
    const outcome = script[key](values);
    if (outcome instanceof Error) throw outcome;
    return { rows: [], rowCount: outcome.rows?.length ?? 0, ...outcome };
  }
  const client = {
    query: (text, values = []) => Promise.resolve(resolveQuery(text, values)),
    release: () => {},
  };
  const pool = {
    query: (text, values = []) => Promise.resolve(resolveQuery(text, values)),
    connect: () => Promise.resolve(client),
    end: () => Promise.resolve(),
  };
  return { pool, client, log };
}
