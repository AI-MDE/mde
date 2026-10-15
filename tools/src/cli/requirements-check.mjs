// The Requirements checks of `mde verify` (the business-requirements Target): what a script can prove
// about the requirement Specs before any judgment of their content, which stays the audit's.
//
//   entity-placement   every entity in an ABE folder under its capability, one Primary Entity per ABE, names unique
//   entity-model       attributes with valid types and a key, and a Display label naming them; relationships as the table, valid, linking real
//                      entities; transitions between declared states; the states held by an enum attribute
//   requirement-links  every link inside specs/requirements/ resolves
//   use-case-references every actor a role, every invoked operation one its entity declares
//   operations-used    every operation that changes something invoked by some use case
//   roles              roles at the top level only, each the actor of some use case
//   business-rules     each rule file linked from an entity, each rule id once
//   capabilities       each capability's overview lists its ABEs, its own first, and links its workflows
//   domain             the Domain's Purpose and Scope written
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles, entityFolders } from './entity-files.mjs';
import { useCaseFiles, readUseCase } from './authorization.mjs';
import { readEntities } from './design-model.mjs';
import { ruleId } from './business-rules.mjs';
import { result, writeCheckReport } from './check-report.mjs';
import { evidenceRows } from './evidence-outline.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const front = (text) => (text.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
const field = (text, key) => front(text).match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '') || null;
const camel = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}\\s*$`, 'i').test(l.trim()));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}
function table(text) {
  const rows = (text || '').split('\n').filter((l) => /^\s*\|/.test(l));
  if (rows.length < 2) return null;
  const split = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = split(rows[0]).map((h) => h.toLowerCase());
  return { head, rows: rows.slice(2).map(split).map((c) => Object.fromEntries(head.map((h, i) => [h, c[i] ?? '']))) };
}
const links = (text) => [...text.replace(/```[\s\S]*?```/g, '').matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]);
const resolveLink = (file, href) => {
  if (/^[a-z]+:/i.test(href) || href.startsWith('#')) return null;
  try { return path.resolve(path.dirname(file), decodeURI(href.split('#')[0])); } catch { return path.resolve(path.dirname(file), href.split('#')[0]); }
};
const mdFiles = (dir) => {
  const out = [];
  (function walk(d) { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) out.push(p); } })(dir);
  return out;
};
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const inside = (dir, p) => { const r = path.relative(dir, p); return r && !r.startsWith('..') && !path.isAbsolute(r); };

const TYPES = new Set(['uuid', 'string', 'text', 'number', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'enum']);
const CARDINALITY = new Set(['1', '0..1', '0..*', '1..*']);
const KIND = new Set(['association', 'composition', 'reference']);
const RESERVED = new Set(['use-cases', 'business-rules', 'events', 'workflows']);

// The rows this module measures, by id: their titles, what they prove, and their Target are the
// Method's (the business-requirements Target's `## Evidence` table).
export const REQUIREMENTS_ROWS = ['entity-placement', 'entity-model', 'requirement-links', 'use-case-references', 'operations-used', 'roles', 'business-rules', 'capabilities', 'domain'];
/** A row's definition, as its Target gives it (evidenceRows); an id the Method does not define keeps its id as title. */
const rowOf = (rows) => (id) => ({ id, ...(rows.get(id) || { title: id, proves: '', target: null }) });


/** The Requirements checks: [result]. */
export function analyzeRequirements({ project, manifest = {}, rows = evidenceRows(project, manifest) }) {
  const def = rowOf(rows);
  const specs = path.resolve(project, manifest.specs || 'specs');
  const requirements = path.join(specs, 'requirements');
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  if (!fs.existsSync(requirements)) return REQUIREMENTS_ROWS.map((id) => result(def(id), [], { missing: 'no requirements yet (specs/requirements/)' }));
  const files = entityFiles(specs);
  const entities = readEntities(specs);
  const byFile = new Map([...entities].map(([name, e]) => [path.resolve(e.file).toLowerCase(), name]));
  const out = [];

  // Entity placement.
  {
    const problems = [];
    const capabilities = path.join(requirements, 'capabilities');
    for (const f of files) if (!inside(capabilities, f)) problems.push({ where: rel(f), file: rel(f), problem: 'not in an ABE folder under its capability (specs/requirements/capabilities/<capability>/<abe>/)' });
    for (const dir of entityFolders(specs).filter((d) => inside(capabilities, d))) {
      const primary = path.join(dir, `${path.basename(dir)}.md`);
      if (!fs.existsSync(primary) || field(read(primary), 'type') !== 'entity') problems.push({ where: rel(dir), problem: `no Primary Entity: the ABE's entity spec is named after its folder (\`${path.basename(dir)}.md\`)` });
    }
    const names = new Map();
    for (const f of files) { const n = field(read(f), 'title') || path.basename(f, '.md'); names.set(n.toLowerCase(), [...(names.get(n.toLowerCase()) || []), f]); }
    for (const [, list] of names) if (list.length > 1) problems.push({ where: list.map(rel).join(', '), problem: `the entity name \`${field(read(list[0]), 'title')}\` is used ${list.length} times` });
    out.push(result(def('entity-placement'), problems, { missing: files.length ? null : 'no entities yet', detail: problems.length ? null : `${files.length} entities placed` }));
  }

  // Entity model.
  {
    const problems = [];
    const names = new Set([...entities.keys()].map((n) => n.toLowerCase()));
    for (const f of files) {
      const text = read(f), where = rel(f), p = (problem) => problems.push({ where, file: where, problem });
      const attrs = table(section(text, 'Attributes'));
      if (!attrs) { p('no `## Attributes` table'); continue; }
      const typeOf = (r) => String(r.type || '').replace(/[`*]/g, '').trim();
      for (const r of attrs.rows) {
        const t = typeOf(r), lower = t.toLowerCase();
        const ok = TYPES.has(lower) || /^enum\s*\(.+\)$/i.test(t) || names.has(lower) || names.has(lower.replace(/\s+ref$/, ''));
        if (!ok) p(`attribute \`${r.attribute}\` has type \`${t}\`, which is not a type of the Method or an entity`);
      }
      if (!attrs.rows.some((r) => /^id$/i.test(String(r.attribute).replace(/[`*]/g, '')) || typeOf(r).toLowerCase() === 'uuid')) p('no key: an `id` attribute, or a `uuid` one');
      // How people recognize a record: `**Display label:** name` (or several attributes), never the bare id.
      const label = text.match(/^\s*\*\*Display label:?\*\*:?\s*(.+)$/im)?.[1];
      if (!label) p('no Display label: `**Display label:** <attribute>` under the Attributes table, the attribute people recognize a record by');
      else {
        const own = new Set(attrs.rows.map((r) => String(r.attribute).replace(/[`*]/g, '').trim().toLowerCase()));
        const named = label.replace(/[`*]/g, '').split(/\s[—–-]\s/)[0].replace(/\([^)]*\)/g, ' ').split(/[\s,+]+|\band\b/).map((w) => w.replace(/[.;:]+$/, '').toLowerCase()).filter((w) => own.has(w));
        if (!named.length) p(`the Display label \`${label.trim()}\` names none of its attributes`);
        else if (named.every((w) => w === 'id')) p('the Display label is the technical id: name the attribute people recognize a record by');
      }
      const rel_ = section(text, 'Relationships');
      if (rel_ !== null && rel_.trim()) {
        const t = table(rel_);
        if (!t) { if (/^\s*[-*]\s+\[/m.test(rel_)) p('relationships are bullets: write them as the table (Related, Role, Cardinality, Kind, Cascade)'); }
        else {
          for (const col of ['related', 'role', 'cardinality', 'kind', 'cascade']) if (!t.head.includes(col)) p(`the Relationships table has no \`${col[0].toUpperCase()}${col.slice(1)}\` column`);
          for (const r of t.rows) {
            const href = (r.related || '').match(/\]\(([^)\s]+)/)?.[1];
            const target = href && resolveLink(f, href);
            if (!target || !byFile.has(target.toLowerCase())) p(`relationship \`${r.related}\` does not link an entity spec`);
            if (r.cardinality !== undefined && !CARDINALITY.has(r.cardinality.replace(/[`\\]/g, '').trim())) p(`relationship \`${r.related}\` has cardinality \`${r.cardinality}\` (1, 0..1, 0..*, or 1..*)`);
            if (r.kind !== undefined && !KIND.has(r.kind.replace(/[`*]/g, '').toLowerCase())) p(`relationship \`${r.related}\` has kind \`${r.kind}\` (association, composition, or reference)`);
          }
        }
      }
      const states = [...(section(text, 'States') || '').matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*/gm)].map((m) => m[1].trim());
      const known = new Set(states.map((s) => s.toLowerCase()));
      for (const m of (section(text, 'Transitions') || '').matchAll(/^\s*[-*]\s+(.+?)\s*(?:→|->)\s*(.+?)\s*:\s*([^(\n]+)/gm)) {
        for (const s of [...m[1].split(','), m[2]].map((x) => x.replace(/[`*]/g, '').trim()).filter(Boolean)) if (!known.has(s.toLowerCase())) p(`the transition \`${m[0].trim().replace(/^[-*]\s+/, '')}\` names \`${s}\`, which is not one of its States`);
      }
      if (states.length) {
        const holder = attrs.rows.find((r) => {
          const t = typeOf(r), values = (t.match(/^enum\s*\((.+)\)$/i)?.[1] || (t.toLowerCase() === 'enum' ? r.description || '' : '')).split(/[,;]/).map((v) => v.replace(/[`*.]/g, '').trim().toLowerCase());
          return states.every((s) => values.includes(s.toLowerCase()));
        });
        if (!holder) p(`no enum attribute holds its states (${states.join(', ')})`);
      }
    }
    out.push(result(def('entity-model'), problems, { missing: files.length ? null : 'no entities yet', detail: problems.length ? null : `${files.length} entities well formed` }));
  }

  // Links.
  {
    const problems = [];
    const docs = mdFiles(requirements);
    let count = 0;
    for (const f of docs) for (const href of links(read(f))) {
      const target = resolveLink(f, href);
      if (!target) continue;
      count++;
      if (!fs.existsSync(target)) problems.push({ where: rel(f), file: rel(f), problem: `links \`${href}\`, which does not exist` });
    }
    out.push(result(def('requirement-links'), problems, { detail: problems.length ? null : `${count} links resolve` }));
  }

  // Use cases: references, and the operations they use.
  const ucFiles = useCaseFiles(specs);
  const useCases = ucFiles.map((f) => ({ file: f, uc: readUseCase(f, byFile), text: read(f) }));
  const rolesDir = path.join(requirements, 'roles');
  {
    const problems = [];
    for (const { file, uc, text } of useCases) {
      const where = rel(file), p = (problem) => problems.push({ where, file: where, problem });
      for (const x of uc.problems) p(x);
      const actors = links(section(text, 'Actors') || '').map((h) => resolveLink(file, h)).filter(Boolean);
      if (!actors.length) p('names no actor (a link to its role in `## Actors`)');
      for (const a of actors) if (!fs.existsSync(a) || !inside(rolesDir, a)) p(`actor \`${path.relative(path.dirname(file), a).split(path.sep).join('/')}\` is not a role of specs/requirements/roles/`);
      for (const o of uc.operations) {
        if (o.operation === 'read' || o.operation === 'list') continue;
        if (!entities.get(o.entity)?.operations.has(o.operation)) p(`invokes \`${o.entity}.${o.operation}\`, which \`${o.entity}\` does not declare`);
      }
    }
    out.push(result(def('use-case-references'), problems, { missing: ucFiles.length ? null : 'no use cases yet', detail: problems.length ? null : `${ucFiles.length} use cases reference real roles and operations` }));
  }
  {
    const problems = [];
    const invoked = new Set(useCases.flatMap(({ uc }) => uc.operations.map((o) => `${o.entity}.${o.operation}`)));
    let total = 0;
    for (const [name, e] of entities) for (const op of e.operations) {
      if (op === 'read' || op === 'list') continue;
      total++;
      if (!invoked.has(`${name}.${op}`)) problems.push({ where: `${name}.${op}`, file: rel(e.file), problem: 'invoked by no use case: no role has a reason to run it' });
    }
    out.push(result(def('operations-used'), problems, { short: true, missing: total ? null : 'no operations yet', detail: problems.length ? `${total - problems.length} of ${total} operations invoked by a use case` : `${total} of ${total} operations invoked by a use case` }));
  }

  // Roles.
  {
    const problems = [];
    const roleFiles = fs.existsSync(rolesDir) ? fs.readdirSync(rolesDir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').map((f) => path.join(rolesDir, f)) : [];
    for (const f of mdFiles(requirements)) if (!inside(rolesDir, f) && field(read(f), 'type') === 'role') problems.push({ where: rel(f), file: rel(f), problem: 'a role outside specs/requirements/roles/: roles are shared at the top level' });
    const actorFiles = useCases.flatMap(({ file, text }) => links(section(text, 'Actors') || '').map((h) => resolveLink(file, h)).filter(Boolean));
    for (const f of roleFiles) if (!actorFiles.some((a) => same(a, f))) problems.push({ where: rel(f), file: rel(f), problem: 'the actor of no use case' });
    out.push(result(def('roles'), problems, { missing: roleFiles.length ? null : 'no roles yet', detail: problems.length ? null : `${roleFiles.length} roles, each an actor` }));
  }

  // Business rules: each rule file linked from an entity; each id once.
  {
    const problems = [];
    const entityTexts = files.map((f) => ({ f, text: read(f) }));
    const ruleFiles = mdFiles(requirements).filter((f) => ['rules', 'business-rules'].includes(path.basename(path.dirname(f))) && path.basename(f).toLowerCase() !== 'readme.md');
    for (const r of ruleFiles) {
      const linked = entityTexts.some(({ f, text }) => links(section(text, 'Rules') || '').some((h) => { const t = resolveLink(f, h); return t && same(t, r); }));
      if (!linked) problems.push({ where: rel(r), file: rel(r), problem: "linked from no entity's `## Rules`: the entities it governs link it" });
    }
    const ids = new Map();
    for (const r of ruleFiles) ids.set(path.basename(r, '.md'), [...(ids.get(path.basename(r, '.md')) || []), rel(r)]);
    for (const { f, text } of entityTexts) for (const m of (section(text, 'Rules') || '').matchAll(/^\s*[-*]\s+\*\*(.+?)\*\*/gm)) { const id = ruleId(m[1]); ids.set(id, [...(ids.get(id) || []), `${rel(f)} (${m[1].trim()})`]); }
    for (const [id, where] of ids) if (where.length > 1) problems.push({ where: where.join(', '), problem: `the rule id \`${id}\` is used ${where.length} times` });
    out.push(result(def('business-rules'), problems, { detail: problems.length ? null : `${ids.size} rules, each id once` }));
  }

  // Capabilities: overview, ABEs (own first), workflows linked.
  {
    const problems = [];
    const capsDir = path.join(requirements, 'capabilities');
    const caps = fs.existsSync(capsDir) ? fs.readdirSync(capsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(capsDir, e.name)) : [];
    for (const cap of caps) {
      const overview = path.join(cap, 'overview.md'), where = rel(overview);
      if (!fs.existsSync(overview)) { problems.push({ where: rel(cap), problem: 'no `overview.md`' }); continue; }
      const text = read(overview), p = (problem) => problems.push({ where, file: where, problem });
      const own = fs.readdirSync(cap, { withFileTypes: true }).filter((e) => e.isDirectory() && !RESERVED.has(e.name.toLowerCase())).map((e) => path.join(cap, e.name));
      const listed = links(section(text, 'ABEs') || '').map((h) => resolveLink(overview, h)).filter(Boolean);
      if (own.length) {
        if (section(text, 'ABEs') === null) p('no `## ABEs` section listing the ABEs it uses');
        for (const abe of own) if (!listed.some((l) => inside(abe, l) || same(l, abe))) p(`does not list its own ABE \`${path.basename(abe)}\``);
        if (listed.length && !own.some((abe) => inside(abe, listed[0]))) p("its first ABE listed is another capability's: list its own first");
      }
      const wfDir = path.join(cap, 'workflows');
      const allLinks = links(text).map((h) => resolveLink(overview, h)).filter(Boolean);
      if (fs.existsSync(wfDir)) for (const wf of fs.readdirSync(wfDir).filter((f) => f.endsWith('.md')).map((f) => path.join(wfDir, f))) {
        if (!allLinks.some((l) => same(l, wf))) p(`does not link its workflow \`${path.basename(wf)}\``);
      }
    }
    out.push(result(def('capabilities'), problems, { missing: caps.length ? null : 'no capabilities yet', detail: problems.length ? null : `${caps.length} capabilities with their overview` }));
  }

  // Domain.
  {
    const problems = [];
    const domain = path.join(requirements, 'domain.md');
    if (!fs.existsSync(domain)) problems.push({ where: 'specs/requirements', problem: 'no `domain.md`' });
    else {
      const text = read(domain);
      for (const [heading, name] of [['Purpose', 'Purpose'], ['Scope(?:\\s*/\\s*Boundaries)?', 'Scope / Boundaries']]) {
        const body = section(text, heading);
        if (body === null) problems.push({ where: rel(domain), file: rel(domain), problem: `no \`## ${name}\`` });
        else if (!body.trim() || /^not yet described\.?$/i.test(body.trim())) problems.push({ where: rel(domain), file: rel(domain), problem: `\`## ${name}\` is not written yet` });
      }
    }
    out.push(result(def('domain'), problems, { detail: problems.length ? null : 'Purpose and Scope written' }));
  }
  return out;
}

/** Runs the Requirements checks and writes `evidence/checks/requirements.md`. */
export function checkRequirements({ project, manifest, reportFile, rows }) {
  const results = analyzeRequirements({ project, manifest, ...(rows ? { rows } : {}) });
  writeCheckReport(reportFile, 'Requirements — what a script can prove', 'Structure, references, and completeness of the requirement Specs. Whether their content is right (a specific rule, a coherent capability, a complete transaction) is the audit\'s.', results, project);
  return { results, report: reportFile };
}
