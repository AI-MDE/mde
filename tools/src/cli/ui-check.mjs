// The UI check of `mde verify`: page specs, the UI catalog, the entities' operations, and the
// tests must agree (method/metamodel/design/page.md, ui-catalog.md). Formats it relies on:
//   - a page's Users and Navigation link to role and page specs;
//   - an action that changes or fetches data names its operation as `entity.op` (the entity's file
//     name, then the operation's name from its Operations list, lower-cased, hyphenated);
//   - the UI catalog's Page column is the page id (the page spec's file name); operations that
//     deliberately have no page are listed under "## Operations without a page", with a reason;
//   - a test scenario proving an operation is tagged @entity.op.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
// "Assign Skill", "AssignSkill", and "assign-skill" are all `assign-skill`.
const slug = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const mdFiles = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort().map((f) => path.join(dir, f)) : []);

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}
const links = (text) => [...(text || '').matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)].map((m) => m[1]).filter((l) => !/^(https?:|mailto:)/.test(l));
const opRefs = (text) => [...(text || '').matchAll(/`([a-z][a-z0-9-]*)\.([a-z][a-z0-9-]*)`/g)].map((m) => `${m[1]}.${m[2]}`);

/** An entity's operations: the bold names of its Operations list, or the first column of its table. */
export function entityOperations(text) {
  const ops = section(text, 'Operations') || '';
  const named = [...ops.matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*(.*)$/gm)].map((m) => ({ name: slug(m[1]), prohibited: /not permitted|prohibited|not allowed/i.test(m[2]) }));
  if (named.length) return named;
  const rows = ops.split('\n').filter((l) => /^\s*\|/.test(l)).slice(2);
  return rows.map((l) => l.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim())).filter((c) => c[0]).map((c) => ({ name: slug(c[0].replace(/[`*]/g, '')), prohibited: /not permitted|prohibited|not allowed/i.test(c.join(' ')) }));
}

/** Runs the UI check over a project's Specs (and its tests). Returns { status, detail, problems, ... }. */
export function analyzeUi({ project, manifest }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const pagesDir = path.join(specs, 'design', 'pages');
  const pages = mdFiles(pagesDir).map((file) => {
    const text = read(file);
    return { file, id: path.basename(file, '.md'), text };
  }).filter((p) => /^type:\s*page\s*$/m.test(p.text.split('\n---')[0]));
  if (!pages.length) return { status: 'passed', detail: 'no pages', problems: new Map(), pages: [] };

  // An entity is named by its spec's file name, wherever it sits: an ABE's folder, or requirements/entities/.
  const entities = new Map(entityFiles(specs).map((file) => [path.basename(file, '.md'), entityOperations(read(file))]));
  const problems = new Map(); // where -> [problem]
  const add = (where, p) => { if (!problems.has(where)) problems.set(where, []); problems.get(where).push(p); };
  const offered = new Map(); // entity.op -> [page ids]

  for (const p of pages) {
    const users = section(p.text, 'Users');
    if (users === null || !links(users).length) add(p.id, 'no `## Users` linking the roles that use the page');
    for (const [heading, kind] of [['Users', 'role'], ['Navigation', 'page'], ['Actions', 'page']]) {
      for (const l of links(section(p.text, heading))) {
        const target = path.resolve(path.dirname(p.file), l);
        if (/\.md$/.test(l) && !fs.existsSync(target)) add(p.id, `${heading} links \`${l}\`, which does not exist${kind === 'role' ? ' (a role spec)' : ''}`);
      }
    }
    for (const ref of opRefs(section(p.text, 'Actions'))) {
      const [entity, op] = ref.split('.');
      if (!entities.has(entity)) add(p.id, `action names \`${ref}\`, but there is no entity \`${entity}\``);
      else if (!entities.get(entity).some((o) => o.name === op)) add(p.id, `action names \`${ref}\`, but \`${entity}\` has no operation \`${op}\` (it has ${entities.get(entity).map((o) => `\`${o.name}\``).join(', ') || 'none'})`);
      else offered.set(ref, [...(offered.get(ref) || []), p.id]);
    }
  }

  // The UI catalog: every row names a page; every page has rows; one route per page, none shared.
  const catalogFile = path.join(specs, 'design', 'ui-catalog.md');
  const pageIds = new Set(pages.map((p) => p.id));
  let withoutPage = new Set();
  const readEntities = new Set();
  if (!fs.existsSync(catalogFile)) add('UI catalog', 'no `specs/design/ui-catalog.md`');
  else {
    const text = read(catalogFile);
    const lines = text.split('\n').filter((l) => /^\s*\|/.test(l));
    const header = lines[0] ? lines[0].replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim().toLowerCase()) : [];
    const col = (name) => header.indexOf(name);
    const routes = new Map();
    const pagesWithRows = new Set();
    for (const l of lines.slice(2)) {
      // A cell may be a link ([agreement-role-detail](pages/agreement-role-detail.md)): the page it
      // names is the link's target file name.
      const cells = l.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim().replace(/`/g, ''))
        .map((c) => { const link = c.match(/^\[[^\]]*\]\(([^)#\s]+)[^)]*\)$/); return link ? path.basename(link[1], '.md') : c; });
      const page = cells[col('page')], route = cells[col('route')], source = cells[col('source')] || '';
      if (!page) continue;
      if (!pageIds.has(page)) { add('UI catalog', `row names page \`${page}\`, which is not a page spec (use the page's file name)`); continue; }
      pagesWithRows.add(page);
      if (route) {
        if (routes.has(route) && routes.get(route) !== page) add('UI catalog', `route \`${route}\` is used by both \`${routes.get(route)}\` and \`${page}\``);
        routes.set(route, page);
      }
      // "LeaveRequest" or "Leave Request" in a Source names the entity `leave-request`.
      const flat = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
      for (const e of entities.keys()) if (flat(source).includes(flat(e))) readEntities.add(e);
    }
    for (const id of pageIds) if (!pagesWithRows.has(id)) add('UI catalog', `page \`${id}\` has no row`);
    withoutPage = new Set(opRefs(section(text, 'Operations without a page')));
  }

  // Operation coverage: every permitted operation is offered on a page, or listed without a page.
  for (const [entity, ops] of entities) {
    for (const o of ops) {
      const ref = `${entity}.${o.name}`;
      if (o.prohibited || withoutPage.has(ref) || offered.has(ref)) continue;
      if (o.name === 'read' && readEntities.has(entity)) continue; // a page whose panel shows the entity reads it
      add('Operation coverage', `\`${ref}\` is offered on no page and not listed under "Operations without a page"`);
    }
  }

  // Tests: every operation a page offers is proven by a scenario tagged @entity.op.
  const appDir = path.resolve(project, manifest.app || 'app');
  const tags = new Set();
  (function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'build'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.feature')) for (const m of read(p).matchAll(/@([a-z][a-z0-9-]*\.[a-z][a-z0-9-]*)/g)) tags.add(m[1]);
    }
  })(appDir);
  for (const [ref, on] of offered) if (!tags.has(ref)) add('Tests', `\`${ref}\` (offered on ${[...new Set(on)].map((p) => `\`${p}\``).join(', ')}) has no scenario tagged \`@${ref}\``);

  const count = [...problems.values()].reduce((n, l) => n + l.length, 0);
  return {
    status: count ? 'failed' : 'passed',
    detail: count ? `${count} problem${count === 1 ? '' : 's'} across ${pages.length} pages` : `${pages.length} pages agree with the catalog, the operations, and the tests`,
    problems, pages, offered,
  };
}

/** Runs the UI check and writes its report. */
export function checkUi({ project, manifest, reportFile }) {
  const r = analyzeUi({ project, manifest });
  if (!r.pages.length) return { status: r.status, detail: r.detail, report: null };
  const lines = [
    '# UI — pages, the UI catalog, operations, and tests', '',
    'Each page spec against the roles, pages, and entity operations it names; the UI catalog against the pages; every permitted operation against the pages that offer it; and every offered operation against a test scenario tagged with it.', '',
    `**${r.status === 'passed' ? 'Agrees' : 'Disagrees'}.** ${r.detail}.`, '',
    ...[...r.problems].flatMap(([where, list]) => [`## ${where}`, '', ...list.map((p) => `- ${p}`), '']),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return { status: r.status, detail: r.detail, report: reportFile };
}
