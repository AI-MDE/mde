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

/**
 * One use case: its actors (role ids) and the operations it invokes, from `## Actors` and
 * `## Invoked Entity Operations` (`- [Entity](path) — Operation, Operation (note)`).
 */
export function readUseCase(file, entityNames) {
  const text = read(file);
  const dir = path.dirname(file);
  const actors = [...section(text, 'Actors').matchAll(/\]\(([^)#\s]+)[^)]*\)/g)].map((m) => roleId(path.resolve(dir, m[1])));
  const operations = [];
  const problems = [];
  for (const line of section(text, 'Invoked Entity Operations').split('\n')) {
    const m = line.match(/^\s*[-*]\s+\[([^\]]+)\]\(([^)#\s]+)[^)]*\)\s*(?:[—–:-]\s*)?(.*)$/);
    if (!m) continue;
    const target = path.resolve(dir, m[2]);
    const entity = entityNames.get(target.toLowerCase());
    if (!entity) { problems.push(`invokes \`${m[1]}\`, but \`${m[2]}\` is not an entity spec`); continue; }
    for (const op of m[3].replace(/\([^)]*\)/g, '').split(/,|\band\b/).map((s) => s.replace(/[`*]/g, '').trim()).filter(Boolean)) operations.push({ entity, operation: camel(op) });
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
  const useCases = useCaseFiles(specs).map((f) => readUseCase(f, entities));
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
  const rolesDir = path.join(specs, 'requirements', 'roles');
  const readers = fs.existsSync(rolesDir) ? fs.readdirSync(rolesDir).filter((f) => f.endsWith('.md')).map((f) => path.join(rolesDir, f)).filter((f) => /^all$/i.test(field(read(f), 'reads') || '')).map(roleId) : [];
  if (readers.length) for (const entity of operationsOf.keys()) grant(entity, 'read', readers);
  const file = { $comment: 'Generated by `mde authorization` from the use cases: a role may run an operation when it is an actor of a use case that invokes it, and may read an entity when it is an actor of a use case that invokes any of its operations. Do not edit; change the use cases.' };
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

/** The Use cases check of `mde verify`: authorization.json is current, and each use case is more than one operation. Writes its report. */
export function checkUseCases({ project, manifest, reportFile }) {
  const auth = generateAuthorization({ project, manifest, check: true });
  if (auth.detail === 'no use cases') return { status: 'passed', detail: 'no use cases', report: null };
  const rel = (file) => path.relative(path.dirname(reportFile), file).split(path.sep).join('/');
  const byUseCase = new Map();
  for (const f of auth.findings) byUseCase.set(f.useCase, [...(byUseCase.get(f.useCase) || []), f.problem]);
  const status = auth.status === 'passed' && !auth.findings.length ? 'passed' : 'failed';
  const lines = [
    '# Use cases — operations and authorization', '',
    'Each use case invokes more than one entity operation, each one its entity declares; and `specs/design/authorization.json` is the one the use cases derive.', '',
    `Authorization: ${auth.status === 'passed' ? 'current' : auth.detail}.`, '',
    ...[...byUseCase].flatMap(([uc, problems]) => [`## [${uc.title}](${rel(uc.file)})`, '', ...problems.map((p) => `- ${p}`), '']),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  const detail = [auth.status === 'passed' ? null : `authorization ${auth.detail}`, auth.findings.length ? `${auth.findings.length} use-case problem${auth.findings.length === 1 ? '' : 's'}` : null].filter(Boolean).join('; ') || 'use cases and authorization agree';
  return { status, detail, report: reportFile };
}
