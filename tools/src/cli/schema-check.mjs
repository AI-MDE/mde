// The Schema check of `mde verify`: each entity's business attributes, its storage, and the real
// database must agree (method/metamodel/design/data-model.md). An entity's storage comes from its
// capability's design (specs/design/capabilities/<capability>/design.json): the design catalog's
// naming convention, the overrides the design gives, and the columns its terms add (design-model.mjs).
// Applications from before the design catalog keep a `## Storage View` in the entity's design file
// (its path under specs/design/) or in its own file: `Table: \`<name>\`` and a
// `Column | Attribute | Type | Constraints` table mapping every column to the attribute it stores.
//
//   spec   — every attribute has exactly one column; every column names a real attribute or a
//            marker (key, foreign key, audit, version, feature: <name>). Needs no database.
//   schema — when the application's configured database is reachable, each Storage View table
//            exists with exactly its declared columns.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { readCatalog, readDesigns, storageFor } from './design-model.mjs';

// A column that stores no attribute says what it is: the key, a foreign key, audit, version, or
// a column a Feature needs (`feature: ordering`, `feature: soft-delete`). The retired `aspect: <name>` is not read: run `mde migrate-features`.
const MARKER = /^(key|primary key|foreign key\b.*|audit|version|feature:\s*\S+)$/i;
const cell = (s) => s.trim().replace(/^`|`$/g, '').replace(/\*\*/g, '').trim();
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}

// The rows of the first Markdown table in `text`, as objects keyed by lower-cased header.
function table(text) {
  const rows = (text || '').split('\n').filter((l) => /^\s*\|/.test(l));
  if (rows.length < 2) return null;
  const split = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map(cell);
  const header = split(rows[0]).map((h) => h.toLowerCase());
  return rows.slice(2).map(split).map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ''])));
}

/** An entity spec's design file: the same path under specs/design/ as under specs/requirements/. */
export function designFileFor(file, specs) {
  const rel = path.relative(path.join(specs, 'requirements'), file);
  return rel.startsWith('..') || path.isAbsolute(rel) ? null : path.join(specs, 'design', rel);
}

/**
 * Reads one entity spec: its attributes, and its storage — from `storage(name, attributes)` (the
 * capability design) when it gives one, else the Storage View of its design file, else of the spec.
 */
export function readEntity(file, designFile = null, storage = null) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (!/^type:\s*entity\s*$/m.test(text.split('\n---')[0])) return null;
  const name = text.match(/^title:\s*(.+)$/m)?.[1].trim() || path.basename(file, '.md');
  const attributes = (table(section(text, 'Attributes')) || []).map((r) => r.attribute).filter(Boolean);
  // Its to-one relationships (cardinality 1 or 0..1): each is stored as a foreign key column.
  const references = (table(section(text, 'Relationships')) || [])
    .filter((r) => /^(0\.\.)?1$/.test(String(r.cardinality || '').trim()))
    .map((r) => String(r.related || '').match(/\[([^\]]+)\]/)?.[1] || String(r.related || '').trim())
    .filter(Boolean);
  const derived = storage?.(name, attributes, references);
  if (derived) return { file, name, attributes, storageView: derived };
  const design = designFile && isFile(designFile) ? fs.readFileSync(designFile, 'utf8').replace(/\r\n/g, '\n') : null;
  const view = (design !== null ? section(design, 'Storage View') : null) ?? section(text, 'Storage View');
  if (view === null) return { file, name, attributes, storageView: null };
  const tableName = view.match(/^\s*Table:\s*`?([\w.]+)`?/mi)?.[1] || null;
  const columns = table(view);
  return { file, name, attributes, storageView: { table: tableName, columns, hasAttributeColumn: !!columns?.length && 'attribute' in columns[0] } };
}

/** The spec problems of one entity (no database needed). */
export function specProblems(entity) {
  const v = entity.storageView;
  if (!v) return ['no `## Storage View` section'];
  const out = [];
  if (!v.table) out.push('the Storage View names no table (`Table: `<name>``)');
  if (!v.columns?.length) return [...out, 'the Storage View has no column table'];
  if (!v.hasAttributeColumn) return [...out, 'the column table has no `Attribute` column mapping columns to attributes'];
  const mapped = new Map();
  for (const c of v.columns) {
    if (!c.column) continue;
    // A reference attribute is stored as its foreign key: `foreign key: client` stores `client`.
    const ref = c.attribute.match(/^foreign key:\s*(\S+)$/i)?.[1];
    if (ref && entity.attributes.includes(ref)) { mapped.set(ref, [...(mapped.get(ref) || []), c.column]); continue; }
    if (MARKER.test(c.attribute)) continue;
    if (!entity.attributes.includes(c.attribute)) out.push(`column \`${c.column}\` names \`${c.attribute || '(nothing)'}\`, which is not an attribute or a marker (key, foreign key, audit, version, feature: <name>)`);
    else mapped.set(c.attribute, [...(mapped.get(c.attribute) || []), c.column]);
  }
  for (const a of entity.attributes) {
    if (/^id$/i.test(a) && v.columns.some((c) => /^key$|^primary key$/i.test(c.attribute))) continue; // the key may stand in for an `id` attribute
    const cols = mapped.get(a) || [];
    if (!cols.length) out.push(`attribute \`${a}\` has no column`);
    if (cols.length > 1) out.push(`attribute \`${a}\` is stored in ${cols.length} columns (${cols.map((c) => `\`${c}\``).join(', ')})`);
  }
  return out;
}

/** The schema problems of one entity, against the real columns of each table (`dbTables`: table -> Set of columns). */
export function schemaProblems(entity, dbTables) {
  const v = entity.storageView;
  if (!v?.table || !v.columns?.length) return [];
  const actual = dbTables.get(v.table.toLowerCase());
  if (!actual) return [`table \`${v.table}\` does not exist in the database`];
  const declared = new Set(v.columns.map((c) => c.column.toLowerCase()).filter(Boolean));
  return [
    ...[...declared].filter((c) => !actual.has(c)).map((c) => `column \`${c}\` is in the Storage View but not in the database`),
    ...[...actual].filter((c) => !declared.has(c)).map((c) => `column \`${c}\` is in the database but not in the Storage View`),
  ];
}

// The application's database settings: DATABASE_URL, or DB_* / PG* values, from the environment or
// the App area's .env files.
function connectionConfig(project, manifest) {
  const env = { ...process.env };
  const app = path.resolve(project, manifest.app || 'app');
  for (const file of [path.join(project, '.env'), path.join(app, '.env'), path.join(app, 'backend', '.env'), path.join(app, 'server', '.env')]) {
    if (!isFile(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  if (env.DATABASE_URL) return { connectionString: env.DATABASE_URL };
  const host = env.DB_HOST || env.PGHOST, database = env.DB_NAME || env.DB_DATABASE || env.PGDATABASE;
  if (!host || !database) return null;
  return { host, database, port: Number(env.DB_PORT || env.PGPORT || 5432), user: env.DB_USER || env.DB_USERNAME || env.PGUSER, password: env.DB_PASSWORD || env.PGPASSWORD };
}

async function readDbTables(config) {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ ...config, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const { rows } = await client.query("select table_name, column_name from information_schema.columns where table_schema = current_schema()");
    const tables = new Map();
    for (const r of rows) {
      const t = r.table_name.toLowerCase();
      if (!tables.has(t)) tables.set(t, new Set());
      tables.get(t).add(r.column_name.toLowerCase());
    }
    return tables;
  } finally { await client.end().catch(() => {}); }
}

/** Runs the Schema check and writes its report. Returns { status, detail, report }. */
export async function checkSchema({ project, manifest, reportFile }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  // Each ABE's folder under its capability, and the older requirements/entities/.
  const files = entityFiles(specs);
  const design = { catalog: readCatalog(specs), designs: readDesigns(specs) };
  const entities = files.map((f) => readEntity(f, designFileFor(f, specs), (name, attributes, references) => storageFor(name, attributes, { ...design, references }))).filter(Boolean);
  if (!entities.length) return { status: 'passed', detail: 'no entities', report: null };

  let dbTables = null, dbNote;
  const config = connectionConfig(project, manifest);
  if (!config) dbNote = 'not checked: no database settings (DATABASE_URL, or DB_HOST and DB_NAME) in the environment or the App area\'s .env';
  else {
    try { dbTables = await readDbTables(config); dbNote = 'checked against the configured database'; }
    catch (e) { dbNote = `not checked: the configured database could not be reached (${e.message.split('\n')[0]})`; }
  }

  const results = entities.map((e) => ({ e, spec: specProblems(e), db: dbTables ? schemaProblems(e, dbTables) : [] }));
  const failing = results.filter((r) => r.spec.length || r.db.length);
  const rel = (file) => path.relative(path.dirname(reportFile), file).split(path.sep).join('/');
  const lines = [
    '# Schema — entities, Storage Views, and the database', '',
    `Each entity's attributes against its Storage View${dbTables ? ', and its Storage View against the real database' : ''}. Database: ${dbNote}.`, '',
    '| Entity | Table | Result |', '|---|---|---|',
    ...results.map((r) => `| [${r.e.name}](${rel(r.e.file)}) | ${r.e.storageView?.table ? `\`${r.e.storageView.table}\`` : '—'} | ${r.spec.length || r.db.length ? `❌ ${[...r.spec, ...r.db].join('; ')}` : '✅ agrees'} |`),
    '',
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  // A failure names its first problem, so the summary says what is wrong, not only how much.
  const first = failing[0] ? `${failing[0].e.name}: ${[...failing[0].spec, ...failing[0].db][0]}` : '';
  const detail = failing.length
    ? `${failing.length} of ${entities.length} entities disagree (${first}${failing.length > 1 || failing[0].spec.length + failing[0].db.length > 1 ? '; …' : ''})${dbTables ? '' : ' (spec only; database not checked)'}`
    : `${entities.length} entities agree${dbTables ? ' with the database' : ' (spec only; database not checked)'}`;
  return { status: failing.length ? 'failed' : 'passed', detail, report: reportFile };
}
