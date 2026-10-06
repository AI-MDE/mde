// Any JSON file, readable (the Workbench's generic JSON reader; a type with its own reader — a
// review, the design catalog, a capability design, the test vocabulary — uses that one instead).
//
//   - something that repeats becomes a table: an array of records, or an object whose values are
//     records with largely the same fields (a catalog's terms), its keys as the first column; an
//     object of sparse maps of plain values (authorization.json: entity → operation → roles) is
//     one table with a row per pair, grouped by the first key;
//   - fields whose name starts with `$` are about the file, not its data: a note at the top;
//   - anything else becomes a structure: each field labeled, nested parts as their own blocks, a
//     deep part folded;
//   - a list of plain values is a row of chips.
//
// The JSON itself stays one click away.
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

const MAX_COLUMNS = 14;    // wider than this, a table stops being readable: show a structure instead
const MAX_ROWS = 1000;     // a longer table is cut, and says so
const FOLD_DEPTH = 3;      // deeper structure starts folded

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
const isRecord = (v: unknown): v is Record<string, Json> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const isScalar = (v: unknown) => v === null || typeof v !== "object";

// The columns of a set of records, in first-seen order, when they are enough alike to be a table:
// at most MAX_COLUMNS, and the average record has at least half of them.
function tableColumns(records: Record<string, Json>[]): string[] | null {
  if (records.length < 2) return null;
  const columns: string[] = [];
  for (const r of records) for (const k of Object.keys(r)) if (!columns.includes(k)) columns.push(k);
  if (!columns.length || columns.length > MAX_COLUMNS) return null;
  const filled = records.reduce((n, r) => n + Object.keys(r).length, 0) / records.length;
  return filled >= columns.length / 2 ? columns : null;
}

function scalar(v: Json): string {
  if (v === null) return `<span class="json-null">—</span>`;
  if (typeof v === "boolean") return `<span class="json-bool">${v ? "yes" : "no"}</span>`;
  if (typeof v === "number") return `<span class="json-number">${v}</span>`;
  const s = String(v);
  if (/^https?:\/\//.test(s)) return `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s)}</a>`;
  return `<span class="json-string${s.length > 80 || s.includes("\n") ? " json-long" : ""}">${esc(s)}</span>`;
}

const chips = (values: Json[]) => `<span class="json-chips">${values.map((v) => `<span class="json-chip">${isScalar(v) ? scalar(v) : esc(JSON.stringify(v))}</span>`).join("")}</span>`;

// A value inside a table cell: plain values as they are, a list of plain values as chips, a small
// record as "field: value" pairs, anything bigger as its own folded block.
function cell(v: Json, depth: number): string {
  if (isScalar(v)) return scalar(v);
  if (Array.isArray(v)) {
    if (!v.length) return scalar(null);
    if (v.every(isScalar) || v.every((x) => Array.isArray(x) && x.every(isScalar))) return chips(v.map((x) => (Array.isArray(x) ? `(${x.join(", ")})` : x)));
  } else if (Object.keys(v).length <= 4 && Object.values(v).every((x) => isScalar(x) || (Array.isArray(x) && x.every(isScalar)))) {
    if (!Object.keys(v).length) return scalar(null);
    return `<span class="json-pairs">${Object.entries(v).map(([k, x]) => `<span><span class="json-key">${esc(k)}</span> ${Array.isArray(x) ? chips(x) : scalar(x)}</span>`).join("")}</span>`;
  }
  return `<details class="json-fold"><summary>${Array.isArray(v) ? `${v.length} items` : `${Object.keys(v).length} fields`}</summary>${render(v, depth + 1)}</details>`;
}

function table(rows: { key?: string; record: Record<string, Json> }[], columns: string[], depth: number, keyLabel?: string): string {
  const shown = rows.slice(0, MAX_ROWS);
  return `<div class="json-table-wrap"><table class="json-table"><thead><tr>${keyLabel !== undefined ? `<th>${esc(keyLabel)}</th>` : ""}${columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${
    shown.map((r) => `<tr>${keyLabel !== undefined ? `<th scope="row">${esc(r.key)}</th>` : ""}${columns.map((c) => `<td>${Object.hasOwn(r.record, c) ? cell(r.record[c], depth) : ""}</td>`).join("")}</tr>`).join("")
  }</tbody></table></div>${rows.length > shown.length ? `<p class="json-more">Showing ${shown.length} of ${rows.length} rows.</p>` : ""}`;
}

// A map of maps whose inner values are plain (or lists of plain values): one row per inner key,
// grouped under its outer key.
function isMapOfPlainMaps(entries: [string, Json][]) {
  return entries.length >= 2 && entries.every(([, x]) => isRecord(x) && Object.keys(x).length > 0
    && Object.values(x).every((y) => isScalar(y) || (Array.isArray(y) && y.every(isScalar))));
}
function groupedTable(entries: [string, Json][], depth: number): string {
  const rows = entries.flatMap(([key, x]) => Object.entries(x as Record<string, Json>).map(([inner, y], i, all) => ({ key, inner, y, first: i === 0, span: all.length })));
  const shown = rows.slice(0, MAX_ROWS);
  return `<div class="json-table-wrap"><table class="json-table json-grouped"><tbody>${
    shown.map((r) => `<tr>${r.first ? `<th scope="rowgroup" rowspan="${r.span}">${esc(r.key)}</th>` : ""}<th scope="row">${esc(r.inner)}</th><td>${cell(r.y, depth)}</td></tr>`).join("")
  }</tbody></table></div>${rows.length > shown.length ? `<p class="json-more">Showing ${shown.length} of ${rows.length} rows.</p>` : ""}`;
}

function render(v: Json, depth = 0): string {
  if (isScalar(v)) return scalar(v);
  if (Array.isArray(v)) {
    if (!v.length) return `<p class="json-empty">No items.</p>`;
    if (v.every(isScalar)) return chips(v);
    const records = v.filter(isRecord);
    if (records.length === v.length) {
      const columns = tableColumns(records);
      if (columns) return table(records.map((record) => ({ record })), columns, depth);
    }
    return `<ol class="json-list">${v.map((x) => `<li>${render(x, depth + 1)}</li>`).join("")}</ol>`;
  }
  // `$` fields describe the file ($schema, $comment): a note above its data.
  const meta = depth === 0 ? Object.entries(v).filter(([k]) => k.startsWith("$")) : [];
  const note = meta.length ? `<div class="json-meta">${meta.map(([k, x]) => `<p><span class="json-key">${esc(k.slice(1))}</span> ${isScalar(x) ? scalar(x) : esc(JSON.stringify(x))}</p>`).join("")}</div>` : "";
  const entries = Object.entries(v).filter(([k]) => !(depth === 0 && k.startsWith("$")));
  if (!entries.length) return note || `<p class="json-empty">No fields.</p>`;
  // A map of records (each key one of a kind): a table, its keys as the first column.
  if (entries.length >= 2 && entries.every(([, x]) => isRecord(x))) {
    const columns = tableColumns(entries.map(([, x]) => x as Record<string, Json>));
    if (columns) return note + table(entries.map(([key, x]) => ({ key, record: x as Record<string, Json> })), columns, depth, "");
    if (isMapOfPlainMaps(entries)) return note + groupedTable(entries, depth);
  }
  return note + `<dl class="json-object">${entries.map(([k, x]) => {
    const block = !isScalar(x) && !(Array.isArray(x) && x.every(isScalar));
    const body = block && depth + 1 >= FOLD_DEPTH
      ? `<details class="json-fold"><summary>${Array.isArray(x) ? `${x.length} items` : `${Object.keys(x as object).length} fields`}</summary>${render(x, depth + 1)}</details>`
      : render(x, depth + 1);
    return `<dt class="json-key${block ? " json-key-block" : ""}">${esc(k)}</dt><dd class="${block ? "json-block" : ""}">${body}</dd>`;
  }).join("")}</dl>`;
}

/** A JSON file as a readable page, with its source folded below. Null when it is not valid JSON. */
export function renderJsonView(parsed: unknown, raw: string): string {
  return `<section class="json-view">${render(parsed as Json)}<details class="json-source"><summary>JSON source</summary><pre>${esc(raw)}</pre></details></section>`;
}
