// The Features check of `mde verify` (method/metamodel/feature.md, docs/MDE-Unified-Features-Proposal.md
// sections 9 and 11). For every application of an optional Feature (a Feature on an object):
//
//   - where it is applied: in the requirements (an entity's, use case's or the Domain's `## Features`,
//     section; an attribute table's Features column. The retired `## Aspects` section and Aspects column are reported, not read), in the capability
//     designs (an entity's or an operation's map), or as a catalog default (the application);
//   - it is known (a Method Feature, by its id or a former name, or an application Feature the
//     catalog defines), valid for the kind of object, and allowed where it is applied (`appliedIn`);
//   - a requirement is realized: by the entity's capability design or a default;
//   - it is implemented once: the catalog's `implementedBy` exists (once there is a backend);
//   - each of its promises is proven ON THAT OBJECT: a passing scenario tagged
//     `@feature:<id>/<promise>` that performs one of the object's operations (`@<entity>.<operation>`).
//     A promise proven on one entity proves nothing for another. The retired `@term:` and `@check:` tags prove nothing and are reported; a `@feature:<id>` tag with no promise shows
//     the Feature was exercised, but no particular promise;
//   - and, when the architecture declares an invocation convention (specs/architecture/overview.md
//     front matter `invocation: { entities, marker }`), each entity's file marks a call for each
//     Feature it applies, and none it does not.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { readCatalog, readDesigns, appliesTo } from './design-model.mjs';
import { readFeatureCatalog, canonicalId, provesOf, kindOf, retiredTags } from './feature-catalog.mjs';
import { scenariosWithResults } from './scenarios.mjs';
import { frontMatter } from './evidence-outline.mjs';
import { vocabularyParser } from './ui-check.mjs';

const read = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const kebab = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').toLowerCase();
const slug = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const section = (text, names) => {
  for (const n of names) { const m = text.match(new RegExp(`^## ${n}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm')); if (m) return m[1]; }
  return '';
};
const titleOf = (text, file) => text.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '') || path.basename(file, '.md');

/** The Feature names a `## Features` section lists: "- id", "- `id`: options", "- **id** (options)". */
export function listedFeatures(text) {
  return [...text.matchAll(/^\s*[-*]\s+[`*]*([A-Za-z][\w.-]*)[`*]*/gm)].map((m) => m[1]).filter((n) => !/^(none|n\/a)$/i.test(n));
}

/** The Feature names in an attribute table's Features column: [{ attribute, name }]. */
function attributeFeatures(text) {
  const rows = section(text, ['Attributes']).split('\n').filter((l) => /^\s*\|/.test(l));
  if (rows.length < 3) return [];
  const head = rows[0].replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim().toLowerCase());
  const col = head.findIndex((h) => h === 'features');
  if (col < 0) return [];
  return rows.slice(2).flatMap((r) => {
    const cells = r.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim());
    return (cells[col] || '').split(/[,;]/).map((x) => x.replace(/[`*]/g, '').trim().split(/[\s(:]/)[0]).filter(Boolean).map((name) => ({ attribute: cells[0].replace(/[`*]/g, ''), name }));
  });
}

function walkMd(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? walkMd(p) : e.name.endsWith('.md') ? [p] : []; });
}

/**
 * Every application of an optional Feature: [{ id, name (as written), object, kind, entity, in: 'requirements'
 * | 'design' | 'default', where }].
 */
export function featureApplications({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const fc = readFeatureCatalog(project, manifest);
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const out = [];
  const add = (name, a) => out.push({ id: canonicalId(name, fc), name, ...a });
  for (const file of entityFiles(specs)) {
    const text = read(file);
    const entity = titleOf(text, file);
    for (const name of listedFeatures(section(text, ['Features']))) add(name, { object: entity, kind: 'entity', entity, in: 'requirements', where: rel(file) });
    for (const { attribute, name } of attributeFeatures(text)) add(name, { object: `${entity}.${attribute}`, kind: 'attribute', entity, in: 'requirements', where: rel(file) });
  }
  for (const file of walkMd(path.join(specs, 'requirements'))) {
    const text = read(file);
    const type = frontMatter(text).type;
    if (type === 'use-case') for (const name of listedFeatures(section(text, ['Features']))) add(name, { object: titleOf(text, file), kind: 'use-case', entity: null, in: 'requirements', where: rel(file) });
    if (type === 'domain' || path.basename(file) === 'domain.md') for (const name of listedFeatures(section(text, ['Features']))) add(name, { object: 'the application', kind: 'app', entity: null, in: 'requirements', where: rel(file) });
  }
  for (const d of readDesigns(specs)) {
    if (d.$error) continue;
    for (const [entity, e] of Object.entries(d.entities || {})) {
      for (const id of Object.keys(e?.terms || {})) out.push({ id, name: id, object: entity, kind: 'entity', entity, in: 'design', where: rel(d.file) });
      for (const [op, applied] of Object.entries(e?.operations || {})) for (const id of Object.keys(applied || {})) out.push({ id, name: id, object: `${entity}.${op}`, kind: 'operation', entity, operation: op, in: 'design', where: rel(d.file) });
    }
  }
  const catalog = readCatalog(specs);
  for (const [kind, list] of Object.entries(catalog?.defaults || {})) for (const id of list || []) out.push({ id, name: id, object: 'the application', kind, entity: null, in: 'default', where: 'specs/design/catalog.json' });
  // The design vocabulary (guard, sets, unique…) is not a Feature.
  return out.filter((a) => !fc.vocabulary.has(a.id) && catalog?.terms?.[a.id]?.source !== 'vocabulary');
}

/** The Features check: { status, detail, count: { have, want }, applications, problems, report }. */
export function analyzeFeatures({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const app = path.resolve(project, manifest.app || 'app');
  const fc = readFeatureCatalog(project, manifest);
  const catalog = readCatalog(specs);
  const designs = readDesigns(specs);
  const all = featureApplications({ project, manifest });
  const { at, scenarios } = scenariosWithResults(project, manifest);
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  // The operations each scenario performs: its operation tags, and the steps whose vocabulary phrase names one.
  let vocabulary = null;
  try { vocabulary = JSON.parse(fs.readFileSync(path.join(specs, 'design', 'test-vocabulary.json'), 'utf8')); } catch { /* none */ }
  const parse = vocabulary ? vocabularyParser(vocabulary) : () => null;
  const performed = new Map(scenarios.map((s) => [s, new Set([
    ...s.tags.map((t) => t.match(/^@([a-z0-9-]+)\.([A-Za-z0-9-]+)$/)).filter(Boolean).map((m) => `${slug(m[1])}.${slug(m[2])}`),
    ...s.steps.map((st) => parse(st.keyword, st.text)).filter((p) => p?.entity && p.operation).map((p) => `${slug(p.entity)}.${slug(p.operation)}`),
  ])]));
  const backend = [path.join(app, 'backend', 'src'), path.join(app, 'server', 'src'), path.join(app, 'src')].some((d) => fs.existsSync(d));
  const problems = [];
  const problem = (where, text) => problems.push({ where, problem: text });

  // Phase 5 of the unified Feature: the retired forms are reported, not read (`mde migrate-features` converts them).
  const migrate = '; run `mde migrate-features`';
  for (const file of walkMd(path.join(specs, 'requirements'))) {
    const text = read(file);
    if (/^## Aspects\s*$/m.test(text)) problem(rel(file), `the retired \`## Aspects\` section is not read: write \`## Features\`${migrate}`);
    if (/^\|[^\n]*\|\s*Aspects\s*\|/m.test(section(text, ['Attributes']))) problem(rel(file), `the retired Aspects column of the attribute table is not read: name it Features${migrate}`);
  }
  for (const a of all) if (a.in === 'requirements' && a.name !== a.id) problem(`${a.object} · ${a.where}`, `\`${a.name}\` is a former name of \`${a.id}\`${migrate}`);
  const retiredTagged = scenarios.filter((s) => retiredTags(s.tags).length);
  if (retiredTagged.length) problem('app tests', `${retiredTagged.length} scenario${retiredTagged.length === 1 ? ' carries' : 's carry'} retired tags (\`@term:\`, \`@check:\`), which prove nothing${migrate}, then name the promise each proves`);

  // One application per Feature and object; requirement and design applications of it are merged.
  const byKey = new Map();
  for (const a of all) {
    const key = `${a.id}@${a.object}`;
    const cur = byKey.get(key);
    if (cur) { cur.in.add(a.in); cur.where.add(a.where); } else byKey.set(key, { ...a, in: new Set([a.in]), where: new Set([a.where]) });
  }
  const applications = [...byKey.values()];
  const definition = (id) => {
    const m = fc.features.get(id);
    if (m) return { source: 'method', name: m.name, scope: m.scope.map(kindOf), appliedIn: m.appliedIn, promises: m.promises };
    const t = catalog?.terms?.[id];
    if (t && t.source !== 'vocabulary') return { source: 'app', name: id, scope: [].concat(t.appliesTo || []), appliedIn: ['requirements', 'design'], promises: Object.entries(t.promises || {}).map(([pid, text]) => ({ id: pid, text })) };
    return null;
  };
  const designed = (entity) => designs.find((d) => d.entities && Object.hasOwn(d.entities, entity));

  for (const a of applications) {
    const def = definition(a.id);
    a.definition = def;
    const where = `${a.object} · ${[...a.where].join(', ')}`;
    if (!def) { problem(where, `\`${a.name}\` is neither an optional Feature of the Method nor a Feature the application's catalog defines`); a.promises = []; continue; }
    if (a.name !== a.id) a.formerly = a.name;
    if (a.in.has('requirements') && def.source === 'method' && !def.scope.includes(a.kind) && !(a.kind === 'use-case' && fc.features.get(a.id)?.scope.includes('use-case'))) problem(where, `\`${a.id}\` does not apply to ${a.kind === 'app' ? 'the application' : `a ${a.kind}`} (it applies to ${fc.features.get(a.id).scope.join(', ')})`);
    if (a.in.has('requirements') && !def.appliedIn.includes('requirements')) problem(where, `\`${a.id}\` is a design choice, not a business need: apply it in the design, not the requirements`);
    if (a.in.has('design') && !a.in.has('requirements') && !def.appliedIn.includes('design')) {
      const askedFor = applications.some((o) => o.id === a.id && o.in.has('requirements') && (o.object === a.object || o.object === a.entity));
      if (!askedFor) problem(where, `\`${a.id}\` is a business need the requirements never asked for: apply it in the requirements, or leave it out`);
    }
    // A requirement on an entity is realized by its capability design or a default.
    if (a.in.has('requirements') && a.kind === 'entity' && catalog && designed(a.entity)) {
      const realized = Object.hasOwn(designed(a.entity).entities[a.entity]?.terms || {}, a.id) || (catalog.defaults?.entity || []).includes(a.id);
      if (!realized) problem(where, `\`${a.id}\` is applied in the requirements but not realized by the capability design or a catalog default`);
    }
    // Implemented once, by the component the catalog names.
    const entry = catalog?.terms?.[a.id];
    a.implementedBy = entry?.implementedBy || null;
    if (backend && catalog && (a.in.has('design') || a.in.has('default'))) {
      if (!entry?.implementedBy) problem(where, `\`${a.id}\` has no \`implementedBy\` in the catalog`);
      else if (!fs.existsSync(path.resolve(project, entry.implementedBy))) problem(where, `\`${a.id}\`'s implementation \`${entry.implementedBy}\` does not exist`);
    }
    // Its promises, on this object: scenarios tagged for the promise that perform one of the object's
    // operations, by an operation tag (@service-request.submit) or a Test Vocabulary step that names it.
    const onObject = (s) => {
      if (!a.entity) return true;
      const ops = performed.get(s) || new Set();
      return a.kind === 'operation' ? ops.has(`${slug(a.entity)}.${slug(a.operation)}`) : [...ops].some((o) => o.startsWith(`${slug(a.entity)}.`));
    };
    const promised = def.promises.length ? def.promises : [{ id: null, text: 'the Feature is exercised (it states no promises)' }];
    const tagged = scenarios.filter((s) => provesOf(s.tags, a.id, fc).feature && onObject(s));
    a.promises = promised.map((p) => {
      const proving = tagged.filter((s) => (p.id ? provesOf(s.tags, a.id, fc).promises.has(p.id) : true)).map((s) => ({ file: rel(s.file), line: s.line, name: s.name, status: s.status }));
      const state = !proving.length ? 'unproven' : proving.some((s) => s.status !== 'passed' && s.status !== 'not-run') ? 'failed' : proving.some((s) => s.status === 'not-run') ? 'not-run' : 'passed';
      return { id: p.id, text: p.text, state, scenarios: proving };
    });
    a.untagged = tagged.filter((s) => !provesOf(s.tags, a.id, fc).promises.size).length;
  }

  // The invocation convention, when the architecture declares one.
  const overview = frontMatter(read(path.join(specs, 'architecture', 'overview.md')));
  const conv = overview.invocation && typeof overview.invocation === 'object' ? overview.invocation : null;
  const invocation = { declared: Boolean(conv?.entities), entities: [] };
  if (invocation.declared) {
    const dir = path.resolve(project, conv.entities);
    const marker = String(conv.marker || 'MDE: {feature}');
    const markerRe = new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\\{feature\\}', '([A-Za-z][\\w.-]*)'), 'g');
    const files = fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)) : [];
    const entities = [...new Set(applications.filter((a) => a.entity && a.definition && !a.in.has('default') || (a.entity && a.in.has('requirements'))).map((a) => a.entity))];
    for (const entity of entities) {
      const names = new Set([entity, kebab(entity), entity.toLowerCase()]);
      const file = files.find((f) => names.has(path.basename(f).replace(/\.[^.]+$/, '').replace(/\.(entity|model|class)$/i, '')));
      const applied = new Set(applications.filter((a) => a.entity === entity && a.definition && (a.in.has('requirements') || a.in.has('design'))).map((a) => a.id));
      if (!file) { problem(`${entity} · ${conv.entities}`, `no implementation file for \`${entity}\` under \`${conv.entities}\` (the architecture's invocation convention)`); invocation.entities.push({ entity, file: null, missing: [...applied], extra: [] }); continue; }
      const text = read(path.join(dir, file)) || '';
      const marked = new Set([...text.matchAll(markerRe)].map((m) => canonicalId(m[1], fc)));
      const defaults = new Set([...(catalog?.defaults?.entity || []), ...(catalog?.defaults?.app || []), ...(catalog?.defaults?.operation || [])]);
      const missing = [...applied].filter((id) => !marked.has(id) && !defaults.has(id));
      const extra = [...marked].filter((id) => !applied.has(id) && !defaults.has(id) && (fc.features.has(id) || catalog?.terms?.[id]));
      const at = `${entity} · ${path.relative(project, path.join(dir, file)).split(path.sep).join('/')}`;
      for (const id of missing) problem(at, `\`${id}\` is applied to \`${entity}\` but no call is marked \`${marker.replace('{feature}', id)}\``);
      for (const id of extra) problem(at, `a call is marked for \`${id}\`, which \`${entity}\` does not apply`);
      invocation.entities.push({ entity, file: path.relative(project, path.join(dir, file)).split(path.sep).join('/'), missing, extra });
    }
  }

  const wanted = applications.flatMap((a) => a.promises);
  const proven = wanted.filter((p) => p.state === 'passed').length;
  const failed = wanted.filter((p) => p.state === 'failed').length;
  const short = applications.filter((a) => a.promises.some((p) => p.state !== 'passed'));
  let status, detail;
  if (!applications.length) { status = 'passed'; detail = 'no optional Feature applied'; }
  else if (!backend) {
    status = problems.length ? 'failed' : 'passed';
    detail = `${applications.length} application${applications.length === 1 ? '' : 's'} of ${new Set(applications.map((a) => a.id)).size} Features${problems.length ? `; ${problems.length} problem${problems.length === 1 ? '' : 's'}` : ''}; no backend yet, so no promise is due`;
  } else {
    status = problems.length || failed ? 'failed' : short.length ? 'partial' : 'passed';
    detail = `${proven} of ${wanted.length} promises proven, on ${applications.length} applications of ${new Set(applications.map((a) => a.id)).size} Features${short.length ? ` (${short.length} short)` : ''}${problems.length ? `; ${problems.length} problem${problems.length === 1 ? '' : 's'}` : ''}`;
  }
  return { status, detail, count: backend ? { have: proven, want: wanted.length } : null, applications, problems, invocation, reportAt: at, backend };
}

const MARK = { passed: '✅', failed: '❌', 'not-run': '⏸️', unproven: '➖' };
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** Runs the Features check and writes its report (evidence/checks/features.md). */
export function checkFeatures({ project, manifest = {}, reportFile }) {
  const r = analyzeFeatures({ project, manifest });
  if (!r.applications.length && !r.problems.length) return { status: r.status, detail: r.detail, report: null, count: r.count };
  const lines = [
    '# Features — applied, realized, and proven on each object', '',
    `**${r.status === 'passed' ? 'Agrees' : r.status === 'partial' ? 'Short' : 'Disagrees'}.** ${r.detail}.`, '',
    `Each optional Feature the application applies, on each object it applies it to: where it is applied (requirements, design, or a catalog default), its implementation, and its promises, each proven only by a passing scenario tagged \`@feature:<id>/<promise>\` that performs an operation of that object, in the last test report${r.reportAt ? ` (${r.reportAt.toISOString()})` : ' (none found)'}. A promise proven on one object proves nothing for another.`, '',
    ...(r.problems.length ? ['## Problems', '', '| Where | Problem |', '|---|---|', ...r.problems.map((p) => `| ${cell(p.where)} | ${cell(p.problem)} |`), ''] : []),
    '## Applications', '',
    '| Feature | On | Applied in | Implemented by | Promises proven |', '|---|---|---|---|---|',
    ...r.applications.map((a) => `| \`${a.id}\`${a.formerly ? ` (written \`${a.formerly}\`)` : ''} | ${cell(a.object)} | ${[...a.in].join(', ')} | ${a.implementedBy ? `\`${a.implementedBy}\`` : '—'} | ${a.promises.filter((p) => p.state === 'passed').length} of ${a.promises.length}${a.untagged ? ` · ${a.untagged} scenario${a.untagged === 1 ? '' : 's'} tagged without a promise` : ''} |`),
    '',
    ...r.applications.filter((a) => a.promises.length).flatMap((a) => [`### \`${a.id}\` on ${a.object}`, '',
      ...a.promises.map((p) => `- ${MARK[p.state]} ${p.id ? `\`${p.id}\` ` : ''}${cell(p.text)}${p.scenarios.length ? ` — ${p.scenarios.map((s) => `\`${s.file}:${s.line}\``).join(', ')}` : ''}`), '']),
    ...(r.invocation.declared ? ['## Invocation convention', '', '| Entity | File | Not marked | Marked, not applied |', '|---|---|---|---|',
      ...r.invocation.entities.map((e) => `| ${e.entity} | ${e.file ? `\`${e.file}\`` : '❌ none'} | ${e.missing.join(', ') || '—'} | ${e.extra.join(', ') || '—'} |`), ''] : []),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return { status: r.status, detail: r.detail, report: reportFile, count: r.count };
}
