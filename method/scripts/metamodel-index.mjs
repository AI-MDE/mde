#!/usr/bin/env node
// The Meta-model's navigation, generated from its type definitions so it cannot drift from them:
//
//   metamodel/index.md                  the entry: a tree of areas, their groups, and each type
//   metamodel/<area>/<group>/README.md  each group's landing page: what it holds, and its types
//   metamodel/shared/README.md          the types every area uses
//
// A type's line is its own icon, title and description (its front matter). The areas and groups,
// their order and what each is for are below; a type is listed in the folder it sits in, so a new
// definition appears without editing this file. The areas' own README.md (requirements/, design/,
// …) are written by hand and left alone: each may itself define the type named after its folder.
//
// Run:  node method/scripts/metamodel-index.mjs          writes the pages
//       node method/scripts/metamodel-index.mjs --check  exits 1 when a page is not as generated
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const methodDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mm = path.join(methodDir, 'metamodel');
const check = process.argv.includes('--check');

// The tree: each area (its README is its page), its groups and what they hold. Types within a
// folder come in `order`, then any others by title.
const AREAS = [
  { dir: 'shared', title: 'Shared', about: 'The types every area uses: a Feature, a Diagram, and the Documentation shipped with an application.',
    order: ['feature', 'diagram', 'documentation'] },
  { dir: 'requirements', title: 'Requirements', groups: [
    { dir: 'model', title: 'Model', about: 'What the application is about: its domain and capabilities, the entities and their tree of subjects, the roles, and the words it uses.',
      order: ['domain', 'capability', 'abe', 'entity', 'role', 'glossary'] },
    { dir: 'behavior', title: 'Behavior', about: 'What happens: the use cases people perform, the workflows across them, the rules that govern them, and the events the business recognizes.',
      order: ['use-case', 'workflow', 'business-rule', 'business-event'] },
    { dir: 'diagrams', title: 'Diagrams', about: 'The requirements drawn: who does what, inside one use case, the data at two levels, and lifecycles.',
      order: ['use-case-diagram', 'use-case-behavior-diagram', 'conceptual-data-model-diagram', 'logical-data-model-diagram', 'state-transition-diagram'] },
  ] },
  { dir: 'architecture', title: 'Architecture', groups: [
    { dir: 'diagrams', title: 'Diagrams', about: 'The architecture drawn: its components and layers, and how they talk for the main request path.',
      order: ['architecture-diagram', 'interaction-diagram'] },
  ] },
  { dir: 'design', title: 'Design', groups: [
    { dir: 'model', title: 'Model', about: "The application's design: each capability's design in JSON, the catalog of terms it uses, how each entity is realized, who may do what, and how it is stored.",
      order: ['capability-design', 'design-catalog', 'entity-design', 'entity-class', 'authorization', 'data-model'] },
    { dir: 'interfaces', title: 'Interfaces', about: 'Where the application meets others: the operations it exposes, and the external systems it calls.',
      order: ['api-contract', 'integration'] },
    { dir: 'diagrams', title: 'Diagrams', about: 'The design drawn: how a person moves through the application, and how its data is stored.',
      order: ['navigation-diagram', 'physical-data-model-diagram'] },
  ] },
  { dir: 'work', title: 'Work', about: 'How the work on the application is going: what it aims at, where it stands, and what was said about it.', groups: [
    { dir: 'progress', title: 'Progress', about: 'Where the work stands: the Goal, the Strategy toward it, the Targets done, the current work and status, the open questions, and what a release changes.',
      order: ['goal', 'strategy', 'targets', 'current-work', 'status', 'questions', 'release-notes'] },
    { dir: 'feedback', title: 'Feedback', about: 'What people and checks said about the work: reviews, annotations, and findings.',
      order: ['review', 'annotation', 'finding'] },
  ] },
  { dir: 'evidence', title: 'Evidence', about: 'What the application is, shown: the results of building, testing, measuring and auditing it.', order: ['evidence-package', 'test-report', 'coverage', 'audit-report', 'architecture-audit'] },
];

const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
// A definition's front matter, when it defines a type.
function typeOf(file) {
  const fm = read(file).match(/^---\n([\s\S]*?)\n---/);
  if (!fm || !/^type:\s*concept-type\s*$/m.test(fm[1])) return null;
  const field = (k) => (fm[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim().replace(/^["']|["']$/g, '') || '';
  return { id: path.basename(file, '.md'), title: field('title'), icon: field('icon'), description: field('description') };
}

// The types defined directly in a folder (not its README), in `order` then by title.
function typesIn(dir, order = []) {
  const abs = path.join(mm, dir);
  if (!fs.existsSync(abs)) return [];
  const types = fs.readdirSync(abs).filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => ({ ...typeOf(path.join(abs, f)), file: `${dir}/${f}` })).filter((t) => t.title);
  const rank = (t) => (order.includes(t.id) ? order.indexOf(t.id) : order.length);
  return types.sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
}

const line = (t, from) => `- [${t.icon ? `${t.icon} ` : ''}${t.title}](${path.posix.relative(from, t.file)}) — ${t.description}`;

const pages = new Map(); // path relative to metamodel -> text
const tree = [];
for (const area of AREAS) {
  const readme = path.join(mm, area.dir, 'README.md');
  const own = fs.existsSync(readme) ? typeOf(readme) : null;
  // Every area has a page: its own README, or (Shared) the one generated below.
  const areaLink = `[${area.title}](${area.dir}/README.md)`;
  tree.push(`- **${areaLink}**${own ? ` — ${own.description}` : area.about ? ` — ${area.about}` : ''}`);
  for (const t of typesIn(area.dir, area.order)) tree.push(`  ${line(t, '')}`);
  for (const group of area.groups || []) {
    const dir = `${area.dir}/${group.dir}`;
    const types = typesIn(dir, group.order);
    tree.push(`  - [${group.title}](${dir}/README.md) — ${group.about}`);
    for (const t of types) tree.push(`    ${line(t, '')}`);
    pages.set(`${dir}/README.md`, [
      '<!-- Generated by method/scripts/metamodel-index.mjs from the definitions below: edit them, not this page. -->',
      '',
      `# ${area.title} › ${group.title}`,
      '',
      group.about,
      '',
      ...types.map((t) => line(t, dir)),
      '',
      `Up: [${area.title}](../README.md) · [Meta-model](${path.posix.relative(dir, 'index.md')})`,
      '',
    ].join('\n'));
  }
  if (!area.groups && !fs.existsSync(readme)) {
    // An area of types only (Shared): its page is generated too.
    pages.set(`${area.dir}/README.md`, [
      '<!-- Generated by method/scripts/metamodel-index.mjs from the definitions below: edit them, not this page. -->',
      '',
      `# ${area.title}`,
      '',
      area.about,
      '',
      ...typesIn(area.dir, area.order).map((t) => line(t, area.dir)),
      '',
      'Up: [Meta-model](../index.md)',
      '',
    ].join('\n'));
  }
}

pages.set('index.md', [
  '<!-- Generated by method/scripts/metamodel-index.mjs from the type definitions: edit them, not this page. -->',
  '',
  '# Meta-Model',
  '',
  "The MDE Meta-Model: every kind of thing an application's knowledge is made of, as a tree. An area holds groups by purpose; a group holds the types. A type's id is its definition's file name, wherever it sits: `type: entity` is `requirements/model/entity.md`. Each definition owns its title, description and icon; this page and the groups' pages are generated from them.",
  '',
  '## Conventions',
  '',
  '- [OKF Model and Tooling Conventions](README.md) — models, type resolution, directory semantics, and tooling.',
  '- [OKF Profile](okf.md) — representation and front matter rules.',
  '- [Overview](overview.md) — the knowledge areas and how they relate.',
  '',
  '## Types',
  '',
  ...tree,
  '',
].join('\n'));

let stale = 0;
for (const [rel, text] of pages) {
  const file = path.join(mm, rel);
  const current = fs.existsSync(file) ? read(file) : null;
  if (current === text) continue;
  stale++;
  if (check) { console.error(`not as generated: metamodel/${rel}`); continue; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  console.log(`wrote metamodel/${rel}`);
}
if (check && stale) process.exit(1);
if (!stale) console.log('The Meta-model navigation is as generated.');
