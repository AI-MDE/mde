// Authorization, derived from the use cases (method/metamodel/design/authorization.md): a role may
// run an operation when it is an actor of a use case that invokes that operation, and may read an
// entity when it is an actor of any use case that invokes one of the entity's operations. The
// result is specs/design/authorization.json, which the runtime enforces; nobody edits it by hand.
//
//   mde authorization [project]          writes the file
//   mde authorization [project] --check  writes nothing; reports whether the file is current
//
// The same pass checks that each use case is more than one operation: a single operation is the
// entity's, invoked by a use case, not a use case of its own.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { contributedConcepts, conceptOfLink } from './contributed-concepts.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const frontmatter = (text) => (text.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
const field = (text, name) => frontmatter(text).match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
// "Assign Skill", "AssignSkill", and "assign-skill" are all `assignSkill`, the runtime's operation name.
const slug = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const camel = (s) => slug(s).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return '';
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}

/** Every use case spec: each capability's use-cases/, and the older requirements/use-cases/. */
export function useCaseFiles(specs) {
  const requirements = path.join(specs, 'requirements');
  const capabilities = path.join(requirements, 'capabilities');
  const dirs = [path.join(requirements, 'use-cases')];
  if (fs.existsSync(capabilities)) for (const c of fs.readdirSync(capabilities, { withFileTypes: true })) if (c.isDirectory()) dirs.push(path.join(capabilities, c.name, 'use-cases'));
  return dirs.filter((d) => fs.existsSync(d))
    .flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => path.join(d, f)))
    .filter((f) => field(read(f), 'type') === 'use-case').sort();
}

// A role as the runtime receives it (x-role): its spec's id, else its file name in camelCase.
function roleId(file) {
  return (fs.existsSync(file) && field(read(file), 'id')) || camel(path.basename(file, '.md'));
}

/** The bodies of every `## <heading>` section whose heading begins with `prefix` (`Alternatives`, `Alternatives / Conditions`). */
function sectionsStarting(text, prefix) {
  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim()).filter((h) => h.toLowerCase().startsWith(prefix.toLowerCase()));
  return [...new Set(headings)].map((h) => section(text, h)).join('\n');
}

/**
 * One use case: its actors (role ids) and the operations it invokes, from `## Actors` and its
 * operation lines (`- [Entity](path) — Operation, Operation (note)`): beneath the steps of `## Flow`
 * and the alternatives (the enhanced use case, method/targets/requirements/business-requirements.md),
 * and in `## Invoked Entity Operations` where a use case still writes one; an operation named in
 * several is invoked once. A concept a Feature contributes
 * (`[WorkItem](…/optional-features/collaboration/work-items.md)`) is named by its Feature's file, as
 * it has no entity spec.
 */
export function readUseCase(file, entityNames, concepts = new Map()) {
  const text = read(file);
  const dir = path.dirname(file);
  const actors = [...section(text, 'Actors').matchAll(/\]\(([^)#\s]+)[^)]*\)/g)].map((m) => roleId(path.resolve(dir, m[1])));
  const operations = [];
  const problems = [];
  const seen = new Set();
  const lines = [section(text, 'Invoked Entity Operations'), section(text, 'Flow'), sectionsStarting(text, 'Alternatives')].join('\n').split('\n');
  for (const line of lines) {
    const m = line.match(/^\s*[-*]\s+\[([^\]]+)\]\(([^)#\s]+)[^)]*\)\s*(?:[—–:-]\s*)?(.*)$/);
    if (!m) continue;
    const target = path.resolve(dir, m[2]);
    const entity = entityNames.get(target.toLowerCase()) || conceptOfLink(concepts, m[1], target)?.name;
    if (!entity) { problems.push(`invokes \`${m[1]}\`, but \`${m[2]}\` is not an entity spec (nor the Feature file of a concept a capability's Features contribute)`); continue; }
    for (const op of m[3].replace(/\([^)]*\)/g, '').split(/,|\band\b/).map((s) => s.replace(/[`*]/g, '').trim()).filter(Boolean)) {
      const key = `${entity}.${camel(op)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      operations.push({ entity, operation: camel(op) });
    }
  }
  return { file, title: field(text, 'title') || path.basename(file, '.md'), id: field(text, 'id') || camel(path.basename(file, '.md')), actors, operations, problems };
}

/** The entity's operations as the runtime names them, from its `## Operations` list, plus its transitions. */
function entityOperations(text) {
  const ops = new Set();
  for (const m of section(text, 'Operations').matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*(.*)$/gm)) if (!/not permitted|prohibited|not allowed/i.test(m[2])) ops.add(camel(m[1]));
  // `- Draft → Submitted: Submit`: the transition is an operation too.
  for (const m of section(text, 'Transitions').matchAll(/^\s*[-*]\s+.*?(?:→|->).*?:\s*([^(\n]+)/gm)) ops.add(camel(m[1].replace(/[`*]/g, '').trim()));
  return ops;
}

/** The Role specs: every .md of specs/requirements/roles/. */
const roleSpecs = (specs) => {
  const dir = path.join(specs, 'requirements', 'roles');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort().map((f) => path.join(dir, f)) : [];
};

/** A role's title and description (its frontmatter `description`, else its Purpose's first paragraph), and `reads: all`. */
function roleOf(file) {
  const text = read(file);
  const title = field(text, 'title') || text.match(/^# (.+)$/m)?.[1].trim() || path.basename(file, '.md');
  const paragraph = section(text, 'Purpose').split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^[|#\-*>]/.test(p)) || '';
  const description = field(text, 'description') || paragraph.replace(/\s*\n\s*/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`|\*\*/g, '').trim();
  return { title, ...(description ? { description } : {}), ...(/^all$/i.test(field(text, 'reads') || '') ? { reads: 'all' } : {}) };
}

/** The role the process engine acts as (the MDE runtime's PROCESS_ENGINE_ROLE default). */
const PROCESS_ENGINE_ROLE = 'processEngine';

/**
 * What the design's processes do, for their engine's grants: the operations their service tasks name
 * (`implementation="<Entity>.<operation>"`), and whether any has a person's step (a user task).
 */
function designedProcessWork(specs) {
  const root = path.join(specs, 'design', 'capabilities');
  const operations = [];
  let people = false;
  if (!fs.existsSync(root)) return { operations, people };
  for (const c of fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const designFile = path.join(root, c.name, 'design.json');
    let design;
    try { design = JSON.parse(fs.readFileSync(designFile, 'utf8')); } catch { continue; }
    for (const p of Object.values(design.processes || {})) {
      const file = path.join(root, c.name, String(p.file || ''));
      if (!p.file || !fs.existsSync(file)) continue;
      const xml = read(file);
      if (/<(?:\w+:)?userTask\b/.test(xml)) people = true;
      for (const m of xml.matchAll(/<(?:\w+:)?serviceTask\b[^>]*\bimplementation="([A-Z]\w*)\.(\w+)"/g)) operations.push({ entity: m[1], operation: m[2] });
    }
  }
  return { operations, people };
}

/** Derives the authorization file's content, and the use-case findings, for a project's Specs. */
export function deriveAuthorization(specs) {
  const entities = new Map(); // absolute file (lower-cased) -> name
  const operationsOf = new Map(); // name -> Set of operations
  for (const file of entityFiles(specs)) {
    const text = read(file);
    const name = field(text, 'title') || text.match(/^# (.+)$/m)?.[1].trim() || path.basename(file, '.md');
    entities.set(path.resolve(file).toLowerCase(), name);
    operationsOf.set(name, entityOperations(text));
  }
  // The concepts a capability's Features contribute are entities here too, with the Feature's operations.
  const concepts = contributedConcepts({ project: path.dirname(path.resolve(specs)), manifest: { specs: path.basename(specs) } });
  for (const c of concepts.values()) if (!operationsOf.has(c.name)) operationsOf.set(c.name, new Set(c.operations));
  const useCases = useCaseFiles(specs).map((f) => readUseCase(f, entities, concepts));
  const grants = {}; // entity -> operation -> Set of roles
  const grant = (entity, operation, roles) => {
    grants[entity] ??= {};
    grants[entity][operation] ??= new Set();
    for (const r of roles) grants[entity][operation].add(r);
  };
  const findings = []; // { useCase, problem }
  for (const uc of useCases) {
    for (const p of uc.problems) findings.push({ useCase: uc, problem: p });
    if (!uc.actors.length) findings.push({ useCase: uc, problem: 'names no actor, so it grants nothing' });
    for (const { entity, operation } of uc.operations) {
      if (operation !== 'read' && !operationsOf.get(entity)?.has(operation)) findings.push({ useCase: uc, problem: `invokes \`${entity}.${operation}\`, which \`${entity}\` does not declare` });
      grant(entity, operation, uc.actors);
      grant(entity, 'read', uc.actors);
    }
    const distinct = new Set(uc.operations.map((o) => `${o.entity}.${o.operation}`));
    if (distinct.size < 2) findings.push({ useCase: uc, problem: distinct.size ? `is a single operation (\`${[...distinct][0]}\`): make it an operation another use case invokes, or give it the steps that make it a use case` : 'invokes no entity operation' });
  }
  // A role whose spec says `reads: all` (oversight, such as a system administrator) reads every entity.
  const roleFiles = roleSpecs(specs);
  const readers = roleFiles.filter((f) => /^all$/i.test(field(read(f), 'reads') || '')).map(roleId);
  if (readers.length) for (const entity of operationsOf.keys()) grant(entity, 'read', readers);
  // The process engine (its role, `processEngine`) may do what the design's processes do: the
  // operations of their system steps, and, for their people's steps, the work items, their links and
  // assignments (the Executable workflow Feature).
  const processWork = designedProcessWork(specs);
  if (processWork.operations.length || processWork.people) {
    for (const { entity, operation } of processWork.operations) { grant(entity, operation, [PROCESS_ENGINE_ROLE]); grant(entity, 'read', [PROCESS_ENGINE_ROLE]); }
    if (processWork.people) {
      const work = { WorkItem: ['read', 'create', 'link', 'complete', 'cancel'], Assignment: ['read', 'assign'], Link: ['read'], WorkItemType: ['read'] };
      for (const [entity, ops] of Object.entries(work)) if (concepts.has(entity) || operationsOf.has(entity)) for (const op of ops) grant(entity, op, [PROCESS_ENGINE_ROLE]);
    }
  }
  const file = { $comment: 'Generated by `mde authorization` from the use cases and the roles: a role may run an operation when it is an actor of a use case that invokes it, and may read an entity when it is an actor of a use case that invokes any of its operations. Do not edit; change the use cases or the roles.' };
  // The roles, as the application shows them: compiled from each Role spec.
  if (roleFiles.length) file.roles = Object.fromEntries(roleFiles.map((f) => [roleId(f), roleOf(f)]).sort(([a], [b]) => a.localeCompare(b)));
  if (processWork.operations.length || processWork.people) {
    file.roles = Object.fromEntries([...Object.entries(file.roles || {}), [PROCESS_ENGINE_ROLE, { title: 'Process engine', description: "The application's process engine, a principal of its own: it runs the design's processes." }]].sort(([a], [b]) => a.localeCompare(b)));
  }
  for (const entity of Object.keys(grants).sort()) {
    file[entity] = {};
    for (const op of Object.keys(grants[entity]).sort()) file[entity][op] = [...grants[entity][op]].sort();
  }
  return { file, useCases, findings };
}

export const authorizationFile = (specs) => path.join(specs, 'design', 'authorization.json');
const serialize = (content) => JSON.stringify(content, null, 2) + '\n';

/** Writes (or, with `check`, compares) specs/design/authorization.json. Returns { status, detail, file, findings }. */
export function generateAuthorization({ project, manifest = {}, check = false }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const { file: content, useCases, findings } = deriveAuthorization(specs);
  const target = authorizationFile(specs);
  const expected = serialize(content);
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null;
  if (!useCases.length) return { status: 'passed', detail: 'no use cases', file: target, findings };
  if (check) {
    const status = current === expected ? 'passed' : 'failed';
    return { status, detail: status === 'passed' ? `current with ${useCases.length} use cases` : `${current === null ? 'missing' : 'out of date'} — run mde authorization`, file: target, findings };
  }
  if (current !== expected) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, expected, 'utf8'); }
  return { status: 'passed', detail: `${current === expected ? 'unchanged' : 'written'} from ${useCases.length} use cases`, file: target, findings };
}
