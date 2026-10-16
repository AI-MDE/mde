// For tests of the Features' checks: run them on a fixture project, and read an Evidence row's result
// as `mde verify` gives it (feature-checks.mjs rowResults), with every failure of the checks measuring it.
import { fileURLToPath } from "node:url";
import { runFeatureChecks, rowResults } from "../../cli/feature-checks.mjs";
import { evidenceRows } from "../../cli/evidence-outline.mjs";

export const methodDir = fileURLToPath(new URL("../../../../method", import.meta.url));

/** Map(rowId -> { status, detail, count, failures }) for a project, from the Method these tools ship. */
export async function rowsOf(project, extra = {}) {
  const { results } = await runFeatureChecks({ project, manifest: {}, methodDir, extra });
  const rows = evidenceRows(project, {});
  const out = rowResults(results, rows);
  for (const [id, r] of out) {
    const row = rows.get(id);
    r.failures = results.filter((x) => (x.measures || []).includes(row.title) && (x.target === row.target || [...rows.values()].filter((y) => y.title === row.title).length === 1)).flatMap((x) => x.failures);
  }
  return out;
}
