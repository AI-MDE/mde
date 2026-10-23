// The facts the Features' checks read (feature-verification-proposal.md): what is the same on
// every stack. The requirements and the design as parsed, the page set, the Authorization, and the
// database's own catalog. No fact reads source code. Checks (method/verification/steps.mjs, and a
// Feature's `check js`) see only these, in the Method's terms.
import fs from 'node:fs';
import path from 'node:path';
import { readEntities, readCatalog, readDesigns, appliesTo } from './design-model.mjs';
import { deriveAuthorization } from './authorization.mjs';
import { workflowFiles, readWorkflow, designedProcesses } from './process-facts.mjs';
import { readFeatureCatalog, retiredInCatalog, kindOf, provesOf, retiredTags } from './feature-catalog.mjs';
import { featureApplications, conceptExtensions } from './features-check.mjs';
import { contributedConcepts } from './contributed-concepts.mjs';
import { scenariosWithResults } from './scenarios.mjs';
import { entityFiles, entityFolders } from './entity-files.mjs';
import { diagramInventory, guideWants, hasUserInterface, architectureDecisions, auditedDecisions, architectureAuditFile, testCounts, buildParts, storageChecked, screenshotScenarios, migrationRun, seedCoverage, hasDatabase, hasOwnBackend, projectEnv } from './evidence-facts.mjs';
import { analyzeSurfaces, apiCoverage, pagesCoverage } from './coverage-report.mjs';
import { readBusinessRules } from './business-rules.mjs';
import { unmatchedReportFeatures, scenarioTags } from './scenarios.mjs';
import { evidenceOutline } from './evidence-outline.mjs';
import { spawnSync } from 'node:child_process';
import { ruleId } from './business-rules.mjs';
import { renderDiagrams } from './render-diagrams.mjs';
import { knowledgeRoot } from '../paths.mjs';
import { validateJson } from '@ai-mde/runtime/json-schema';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
export const camel = (s) => String(s).trim().replace(/[^A-Za-z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^[A-Z]+(?=[A-Z][a-z]|$)|^[A-Z]/, (c) => c.toLowerCase());
const section = (text, heading) => (text.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm')) || [])[1] || '';
const tableRows = (text) => text.split('\n').filter((l) => /^\s*\|/.test(l)).slice(2).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));

/** The project's .env and the process's environment, the process winning. */
function environment(project) {
  const env = {};
  for (const file of [path.join(project, '.env'), path.join(project, 'app', '.env')]) {
    if (!fs.existsSync(file)) continue;
    for (const m of read(file).matchAll(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/gm)) env[m[1]] ??= m[2].replace(/^["']|["']$/g, '');
  }
  return { ...env, ...process.env };
}

/** The database's catalog (tables, columns, foreign keys), or null when the application has none configured or it cannot be reached. */
async function readDatabase(env) {
  if (!env.DATABASE_URL && !(env.DB_HOST && env.DB_NAME)) return null;
  let pg;
  try { pg = (await import('pg')).default; } catch { return null; }
  const client = new pg.Client(env.DATABASE_URL && !env.DB_NAME ? { connectionString: env.DATABASE_URL } : { host: env.DB_HOST, port: Number(env.DB_PORT || 5432), database: env.DB_NAME, user: env.DB_USER, password: env.DB_PASSWORD, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    const tables = new Map();
    const columns = await client.query(`SELECT table_name, column_name, is_nullable, data_type, numeric_precision, numeric_scale FROM information_schema.columns WHERE table_schema = 'public'`);
    for (const c of columns.rows) {
      if (!tables.has(c.table_name)) tables.set(c.table_name, { columns: new Map(), foreignKeys: [], primaryKey: [] });
      const type = c.data_type === 'numeric' && c.numeric_precision != null ? `numeric(${c.numeric_precision},${c.numeric_scale})` : c.data_type;
      tables.get(c.table_name).columns.set(c.column_name, { type, nullable: c.is_nullable === 'YES' });
    }
    const keys = await client.query(`SELECT tc.table_name, tc.constraint_type, kcu.column_name, ccu.table_name AS references_table
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
      LEFT JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name AND tc.constraint_type = 'FOREIGN KEY'
      WHERE tc.table_schema = 'public' AND tc.constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY')`);
    for (const k of keys.rows) {
      const t = tables.get(k.table_name);
      if (!t) continue;
      if (k.constraint_type === 'PRIMARY KEY') t.primaryKey.push(k.column_name);
      else t.foreignKeys.push({ column: k.column_name, references: k.references_table });
    }
    return { name: client.database, tables };
  } catch { return null; } finally { await client.end().catch(() => {}); }
}

/** An entity's states and transitions from its requirement (`## States`, `## Transitions`), or null when it has none. */
function statesOf(text) {
  const values = [...section(text, 'States').matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*/gm)].map((m) => m[1].trim());
  const transitions = [...section(text, 'Transitions').matchAll(/^\s*[-*]\s+\**([^*→>-]+?)\**\s*(?:→|->)\s*\**([^*:]+?)\**\s*:\s*([^(\n]+)/gm)]
    .map((m) => ({ from: m[1].trim(), to: m[2].trim(), operation: camel(m[3].replace(/[`*]/g, '')) }));
  return values.length || transitions.length ? { values, transitions } : null;
}

// The business types an attribute's Type may be (method/metamodel/requirements/entity.md); any other Type is a reference.
const BUSINESS_TYPES = ['uuid', 'string', 'text', 'number', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'enum'];

/**
 * Each attribute's business type from an entity's `## Attributes` table: name -> { type, values }
 * (values for an enum, from `enum(A, B)` or its Description, as the runtime reads them). A
 * reference's type is null.
 */
function attributeTypes(table) {
  const out = {};
  for (const [name, typeText = '', , description = ''] of tableRows(table)) {
    const attribute = name.replace(/[`*]/g, '').trim();
    if (!attribute) continue;
    const type = typeText.toLowerCase().replace(/\(.*\)$/, '').trim() || 'string';
    if (!BUSINESS_TYPES.includes(type)) { out[attribute] = { type: null }; continue; }
    const listed = typeText.match(/^enum\s*\((.+)\)$/i)?.[1];
    out[attribute] = type === 'enum'
      ? { type, values: (listed || description).split(/,|;/).map((v) => v.replace(/\.$/, '').trim()).filter((v) => v && v.length < 40) }
      : { type };
  }
  return out;
}

// The JSON Schema validator is the runtime's, so the checks and the model loader judge a design alike.
export { validateJson } from '@ai-mde/runtime/json-schema';

/** Every fact a check may read, for one project. */
export async function loadFacts({ project, manifest = {}, methodDir }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const rel = (file) => path.relative(project, file).split(path.sep).join('/');
  const exists = (r) => fs.existsSync(path.join(project, String(r).split('#')[0]));

  // The requirements: entities and use cases, as the tools already read them.
  const entities = new Map();
  for (const [name, e] of readEntities(specs)) {
    const text = read(e.file);
    const toOne = tableRows(section(text, 'Relationships'))
      .filter((r) => /^(0\.\.)?1$/.test(r[2] || ''))
      .map((r) => ({ name: camel(r[1]), references: (r[0].match(/\[([^\]]+)\]/) || [])[1] || r[0] }));
    const label = (text.match(/^\*\*Display label:\*\*\s*(.+)$/m) || [])[1]?.trim().split(/\s+/) || [];
    entities.set(name, { name, file: rel(e.file), capability: e.capability, attributes: e.attributes, types: attributeTypes(section(text, 'Attributes')), operations: [...e.operations], relationships: toOne, label, states: statesOf(text) });
  }
  const { useCases: parsed, file: derivedAuthorization } = deriveAuthorization(specs);
  const capabilityOf = (file) => path.relative(path.join(specs, 'requirements', 'capabilities'), file).split(path.sep)[0];
  const useCases = parsed.map((u) => ({ id: path.basename(u.file, '.md'), title: u.title, file: rel(u.file), capability: capabilityOf(u.file), actors: u.actors, operations: u.operations.map((o) => `${o.entity}.${o.operation}`), problems: u.problems }));
  const rolesDir = path.join(specs, 'requirements', 'roles');
  const roles = fs.existsSync(rolesDir) ? fs.readdirSync(rolesDir).filter((f) => f.endsWith('.md')).map((f) => camel(path.basename(f, '.md'))) : [];
  // The workflows (an executable one's steps, by kind): its roles by id, as the Authorization names them.
  const entityByFile = new Map([...entities.values()].map((e) => [path.resolve(project, e.file).toLowerCase(), e.name]));
  const roleIdOf = (file) => (fs.existsSync(file) && (read(file).match(/^id:\s*(.+)$/m)?.[1].trim())) || camel(path.basename(file, '.md'));
  const workflows = workflowFiles(specs).map((f) => ({ ...readWorkflow(f, { entityByFile, roleId: roleIdOf }), file: rel(f), capability: capabilityOf(f) }));

  // The design: each capability's design.json as written, its schema, the page set, the Authorization.
  const capRoot = path.join(specs, 'design', 'capabilities');
  const designs = fs.existsSync(capRoot) ? fs.readdirSync(capRoot, { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => path.join(capRoot, d.name, 'design.json')).filter((f) => fs.existsSync(f))
    .map((f) => ({ capability: path.basename(path.dirname(f)), file: rel(f), json: readJson(f) })) : [];
  const processes = await designedProcesses(designs, { specs, rel });
  const schemaFile = [methodDir && path.join(methodDir, 'metamodel', 'design', 'capability-design.schema.json')].find((f) => f && fs.existsSync(f));
  const pageSetFile = path.join(specs, 'design', 'page-set.md');
  const pageSet = fs.existsSync(pageSetFile) ? [...read(pageSetFile).matchAll(/<a id="([a-z0-9-]+)"><\/a>/g)].map((m) => m[1]) : [];

  // Every requirement document's headings and attribute-table columns (for the retired forms).
  const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? walk(p) : e.name.endsWith('.md') ? [p] : []; }) : []);
  const documents = walk(path.join(specs, 'requirements')).map((f) => {
    const text = read(f);
    const head = section(text, 'Attributes').split('\n').find((l) => /^\s*\|/.test(l));
    return { file: rel(f), headings: [...text.matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]), attributeColumns: head ? head.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()) : [] };
  });

  // The design catalog and the capability designs, as the tools read them: Feature ids canonical,
  // an operation's Features and design words apart from its realization.
  const catalog = readCatalog(specs);
  const applied = readDesigns(specs).map((d) => ({
    file: rel(d.file), folder: d.folder, capability: d.capability, type: d.type, error: d.$error || null, retired: d.retired || [],
    entities: Object.fromEntries(Object.entries(d.entities || {}).map(([n, e]) => [n, { features: e?.terms || {}, operations: e?.operations || {}, storageColumns: Object.keys(e?.storage?.columns || {}) }])),
  }));

  // The optional Features applied (requirements, designs, catalog defaults), each with its definition.
  const fc = readFeatureCatalog(project, manifest);
  const definition = (id) => {
    const m = fc.features.get(id);
    if (m) return { source: 'method', scope: m.scope.map(kindOf), appliedIn: m.appliedIn, promises: m.promises.map((x) => ({ id: x.id, text: x.text })),
      ...(m.contributes ? { contributes: m.contributes, uses: m.uses || [], concepts: m.concepts || {}, events: m.events || [] } : {}) };
    const t = catalog?.terms?.[id];
    if (t && t.source !== 'vocabulary') return { source: 'app', scope: [].concat(t.appliesTo || []), appliedIn: ['requirements', 'design'], promises: Object.entries(t.promises || {}).map(([pid, text]) => ({ id: pid, text })) };
    return null;
  };
  const featureUses = featureApplications({ project, manifest }).map((a) => ({ ...a, definition: definition(a.id) }));

  // The test scenarios of the last report: their tags, results, and the operations they perform (@entity.operation).
  const slug = (x) => String(x).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const { at, scenarios } = scenariosWithResults(project, manifest);
  const tests = { reportAt: at || null, scenarios: scenarios.map((x) => ({ file: rel(x.file), line: x.line, name: x.name, status: x.status, tags: x.tags,
    operations: x.tags.map((t) => t.match(/^@([a-z0-9-]+)\.([A-Za-z0-9-]+)$/)).filter(Boolean).map((m) => `${slug(m[1])}.${slug(m[2])}`) })) };
  const appDir = path.resolve(project, manifest.app || 'app');

  // The lint report (SARIF, the standard output of static analysis, which `mde:lint` writes) and the
  // agent's recorded judgments of the `ask` Checks.
  const evidence = path.resolve(project, manifest.evidence || 'evidence');
  const sarif = readJson(path.join(evidence, 'tests', 'lint.sarif'));
  const lint = sarif?.runs ? {
    rules: sarif.runs.flatMap((r) => (r.tool?.driver?.rules || []).map((x) => ({ id: x.id, tags: x.properties?.tags || [] }))),
    results: sarif.runs.flatMap((r) => (r.results || []).map((x) => {
      const loc = x.locations?.[0]?.physicalLocation;
      return { ruleId: x.ruleId, message: x.message?.text || '', suppressed: Boolean(x.suppressions?.length), where: loc ? `${loc.artifactLocation?.uri || ''}${loc.region?.startLine ? `:${loc.region.startLine}` : ''}` : '' };
    })),
  } : null;
  const answers = readJson(path.join(evidence, 'checks', 'answers.json'));

  // Every Specs document (the OKF files): its area, front matter, text, and links resolved; the
  // folders under specs/; the Meta-model's concept types, and the Method's stacks and Targets.
  const mdUnder = (dir) => { const out = []; (function walk(d) { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) out.push(p); } })(dir); return out.sort(); };
  const linksOf = (text) => [...text.replace(/```[\s\S]*?```/g, '').matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]);
  const docOf = (f, dir) => {
    const text = read(f);
    const block = text.match(/^---\n([\s\S]*?)\n---/);
    const fields = Object.fromEntries([...(block?.[1] || '').matchAll(/^([A-Za-z][\w-]*):\s*(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]));
    const links = linksOf(text).map((href) => {
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('/')) return { href, target: null, exists: true, external: true };
      let target; try { target = path.resolve(path.dirname(f), decodeURI(href.split('#')[0])); } catch { target = path.resolve(path.dirname(f), href.split('#')[0]); }
      return { href, target: rel(target), exists: fs.existsSync(target), external: false, inCode: false };
    });
    return { file: rel(f), area: path.relative(specs, f).split(path.sep)[0], name: path.basename(f), front: block ? block[1] : null, fields, text, links };
  };
  const docs = mdUnder(specs).map((f) => docOf(f));
  // A link inside inline code is no link (the OKF check reads links that way): each document says which hrefs are.
  for (const d of docs) d.codeHrefs = [...d.text.replace(/```[\s\S]*?```/g, '').matchAll(/`[^`\n]*`/g)].flatMap((m) => linksOf(m[0]));
  const dirs = (root) => { const out = []; (function walk(d) { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith('.')) { const p = path.join(d, e.name); out.push(rel(p)); walk(p); } })(root); return out; };
  const methodDirs = [methodDir, path.join(knowledgeRoot, 'method')].filter((d) => d && fs.existsSync(d));
  const conceptTypes = new Set();
  const mm = methodDirs.map((d) => path.join(d, 'metamodel')).find((d) => fs.existsSync(d));
  for (const f of mm ? mdUnder(mm) : []) if (/^type:\s*concept-type\s*$/m.test(read(f).match(/^---\n([\s\S]*?)\n---/)?.[1] || '')) conceptTypes.add(path.basename(f) === 'README.md' ? path.basename(path.dirname(f)) : path.basename(f, '.md'));
  const stacks = new Set(methodDirs.flatMap((d) => (fs.existsSync(path.join(d, 'stacks')) ? fs.readdirSync(path.join(d, 'stacks')).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, '')) : [])));
  const targetIds = new Set(methodDirs.flatMap((d) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'targets', 'catalogue.json'), 'utf8')).map((t) => t.id); } catch { return []; } }));
  const rendered = await renderDiagrams({ project, check: true }).catch(() => ({ diagrams: [] }));

  // The runs, as the application leaves them: its logs, the build's parts, the test counts, the
  // migration and seed reports, storage read back by tests, screenshots, and what is built and tested.
  const logsDir = path.join(evidence, 'tests', 'logs');
  const logs = Object.fromEntries((fs.existsSync(logsDir) ? fs.readdirSync(logsDir) : []).filter((n) => n.endsWith('.log')).map((n) => [n, read(path.join(logsDir, n))]));
  const packages = [project, appDir, ...['backend', 'frontend', 'server', 'web', 'ui', 'client', 'api'].map((n) => path.join(appDir, n))].map((d) => path.join(d, 'package.json')).filter((f) => fs.existsSync(f));
  const pkgs = packages.map((f) => readJson(f) || {});
  const deps = [...new Set(pkgs.flatMap((p) => [p.name, ...Object.keys({ ...p.dependencies, ...p.devDependencies, ...p.peerDependencies, ...p.optionalDependencies })].filter(Boolean)))];
  const rootPkg = readJson(path.join(project, 'package.json')) || {};
  const firstDir = (list) => list.find((d) => fs.existsSync(d)) || null;
  const backendSrc = firstDir([path.join(appDir, 'backend', 'src'), path.join(appDir, 'server', 'src'), path.join(appDir, 'api', 'src'), path.join(appDir, 'src')]);
  const frontendSrc = firstDir([path.join(appDir, 'frontend', 'src'), path.join(appDir, 'web', 'src'), path.join(appDir, 'ui', 'src'), path.join(appDir, 'client', 'src')]);
  const keysOf = (file) => (fs.existsSync(file) ? [...new Set(read(file).split('\n').map((l) => l.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1]).filter(Boolean))] : null);
  const tracked = spawnSync('git', ['-C', project, 'ls-files', '--error-unmatch', '.env'], { encoding: 'utf8' }).status === 0;
  const serverLogFile = [path.join(evidence, 'tests', 'api', 'run.log'), path.join(logsDir, 'api-server.log'), path.join(logsDir, 'api-run.log')].find((f) => fs.existsSync(f));
  const stackName = docs.find((d) => d.file.toLowerCase() === `${rel(specs)}/architecture/overview.md`.toLowerCase())?.fields.stack || null;
  const stackYaml = stackName ? methodDirs.map((d) => path.join(d, 'stacks', `${stackName}.yaml`)).filter((f) => fs.existsSync(f)).map(read)[0] || null : null;
  let surfaces = null;
  try { surfaces = analyzeSurfaces({ project, manifest }); } catch { /* nothing to measure yet */ }
  const goalScope = (() => { try { return evidenceOutline(project, manifest).goal.scope; } catch { return 'whole'; } })();
  const ruleList = readBusinessRules(specs);
  const unmatched = unmatchedReportFeatures(project, manifest);
  const runs = {
    logs, scripts: rootPkg.scripts || {}, appName: rootPkg.name || path.basename(project),
    build: { parts: buildParts(project, manifest) }, tests: testCounts(project, manifest),
    migration: (() => { const m = migrationRun(project, manifest); return { ...m, file: rel(m.file) }; })(),
    seed: (() => { const s = seedCoverage(project, manifest, goalScope === 'whole' ? null : new Set(goalScope.capabilities), readEntities(specs)); return { ...s, file: s.file ? rel(s.file) : null }; })(),
    storage: (() => { const s = storageChecked(project, manifest); return { checked: [...s.checked], failing: [...s.failing] }; })(),
    screenshots: screenshotScenarios(project, manifest),
    serverLog: serverLogFile ? { file: rel(serverLogFile), text: read(serverLogFile) } : null,
    coverage: surfaces ? { api: apiCoverage(surfaces), pages: pagesCoverage(surfaces) } : null,
    unmatchedReports: { report: unmatched.report ? path.basename(unmatched.report) : null, missing: unmatched.missing },
    script: null,   // this run's mde:build and mde:test, when mde verify gives them
  };

  return {
    runs,
    tests: { ...tests, tags: [...scenarioTags(appDir)] },
    audit: (() => { const decisions = architectureDecisions(project, manifest).length, file = architectureAuditFile(project, manifest); return { decisions, audited: Math.min(auditedDecisions(project, manifest), decisions), file: file ? rel(file) : null }; })(),
    rules: ruleList.map((r) => ({ id: r.id, name: r.name, entity: r.entity || null, file: rel(r.file) })),
    deps, stack: stackName ? { name: stackName, yaml: stackYaml } : null,
    config: { env: projectEnv(project), envKeys: keysOf(path.join(project, '.env')), exampleKeys: keysOf(path.join(project, '.env.example')), envTracked: tracked },
    specs: { root: rel(specs), docs, dirs: dirs(specs), entityFiles: entityFiles(specs).map(rel), entityFolders: entityFolders(specs).map(rel), exists: (r) => fs.existsSync(path.join(project, r)) },
    method: { conceptTypes, stacks, targetIds, version: methodDirs.map((d) => path.join(d, 'VERSION.md')).filter((f) => fs.existsSync(f)).map((f) => read(f).match(/\d+\.\d+\.\d+/)?.[0])[0] || null },
    diagrams: { inventory: diagramInventory(project, manifest), rendered: rendered.diagrams || [] },
    guides: guideWants(project, manifest),
    ruleId,
    lint,
    answers,
    project,
    // The concepts a capability's Features contribute, as requirement entities of it (contributed-concepts.mjs).
    requirements: { entities, useCases, roles, workflows, documents, concepts: new Map([...contributedConcepts({ project, manifest })].map(([n, c]) => [n, { ...c, rules: c.rules.map(rel) }])) },
    features: { uses: featureUses, catalogFeatures: [...fc.features.keys()], formerNames: Object.fromEntries(fc.aliases), slug,
      // The Features that contribute concepts, by id, and what each capability adds to their concepts.
      contributing: Object.fromEntries([...fc.features.values()].filter((f) => f.contributes?.length).map((f) => [f.id, { contributes: f.contributes, uses: f.uses || [], concepts: f.concepts || {}, events: f.events || [] }])),
      extensions: conceptExtensions(specs).map((x) => ({ ...x, file: rel(x.file), rules: (x.rules || []).map(rel) })) },
    app: { docs: rel(path.join(appDir, 'docs')), declaresDatabase: hasDatabase(project, manifest), ownBackend: hasOwnBackend(project, manifest), backendSource: backendSrc ? rel(backendSrc) : null, frontendSource: frontendSrc ? rel(frontendSrc) : null,
      dependsOnDatabase: fs.existsSync(path.join(appDir, 'migrations')) || fs.existsSync(path.join(appDir, 'backend', 'migrations')) || deps.includes('pg') || deps.includes('mysql2') || deps.includes('better-sqlite3'), hasBackend: [path.join(appDir, 'backend', 'src'), path.join(appDir, 'server', 'src'), path.join(appDir, 'src')].some((d) => fs.existsSync(d)), hasUserInterface: hasUserInterface(project, manifest),
      guidesPresent: fs.existsSync(path.join(appDir, 'docs')) ? fs.readdirSync(path.join(appDir, 'docs')).filter((n) => /guide.*\.md$/i.test(n)).sort().map((n) => n.replace(/\.md$/, '')) : [],
      // The user guide's sections, by their anchors (`<a id="<page>"></a>`): a page's is its page-set id.
      userGuide: (() => { const f = path.join(appDir, 'docs', 'user-guide.md'); return fs.existsSync(f) ? { file: rel(f), anchors: [...read(f).matchAll(/^\s*<a id="([^"]+)"><\/a>\s*$/gm)].map((m) => m[1]) } : null; })() },
    proves: (tags, id) => provesOf(tags, id),
    retiredTags,
    appliesTo,
    design: {
      capabilities: designs,
      processes,
      schema: schemaFile ? readJson(schemaFile) : null,
      pageSet,
      authorization: readJson(path.join(specs, 'design', 'authorization.json')),
      derivedAuthorization,
      catalog: catalog && !catalog.$error ? { terms: catalog.terms || {}, defaults: catalog.defaults || {}, retired: retiredInCatalog(catalog) } : catalog,
      applied,
    },
    db: await readDatabase(environment(project)),
    exists,
    validateJson,
  };
}
