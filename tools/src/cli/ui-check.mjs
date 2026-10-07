// The UI check of `mde verify`: what users can do is proven by tests. Pages are not specified one
// by one (method/architecture/ui.md, "UI conventions"): they are generated from the requirements,
// and the running application is checked instead. So the check reads the use cases, not page
// documents:
//
//   - every use case is proven by a test scenario (in a `.feature` file, or a test whose name
//     carries the tag, under the App area) tagged
//     with the use case's file name (`@log-service-request`), or by a scenario for each operation
//     it invokes, tagged `@<entity>.<operation>` (`@service-request.submit`): the entity's file
//     name, then the operation's name, lower-cased and hyphenated;
//   - every guard a capability design names has a rejection scenario tagged `@rule:<rule>`
//     (`@rule:each-technician-holds-every-required-skill`);
//   - when the application has a Test Vocabulary (specs/design/test-vocabulary.json), every step
//     of every `.feature` file is one of its phrases (method feature readable-test-data);
//   - page specifications left from before (`specs/design/pages/`) are reported as no longer used.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { useCaseFiles, readUseCase } from './authorization.mjs';
import { readDesigns } from './design-model.mjs';
import { featureFiles } from './scenarios.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
// "Assign Skill", "AssignSkill", "assignSkill", and "assign-skill" are all `assign-skill`.
const slug = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}

/** An entity's operations: the bold names of its Operations list, or the first column of its table. */
export function entityOperations(text) {
  const ops = section(text, 'Operations') || '';
  const named = [...ops.matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*(.*)$/gm)].map((m) => ({ name: slug(m[1]), prohibited: /not permitted|prohibited|not allowed/i.test(m[2]) }));
  if (named.length) return named;
  const rows = ops.split('\n').filter((l) => /^\s*\|/.test(l)).slice(2);
  return rows.map((l) => l.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim())).filter((c) => c[0]).map((c) => ({ name: slug(c[0].replace(/[`*]/g, '')), prohibited: /not permitted|prohibited|not allowed/i.test(c.join(' ')) }));
}

// Every tag in the App area's tests: Gherkin tags, and tags written in test names.
function scenarioTags(appDir) {
  const tags = new Set();
  (function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'build'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      // A Gherkin scenario's tags, or a tag in a test's name (`it("adds a customer @add-customer")`).
      else if (/\.feature$|\.(test|spec)\.[cm]?[jt]sx?$/.test(e.name)) for (const m of read(p).matchAll(/(?:^|[\s"'`(])@([a-z][a-z0-9-]*(?:[.:][a-z][a-z0-9-]*)?)/gm)) tags.add(m[1]);
    }
  })(appDir);
  return tags;
}

// A vocabulary phrase as a regular expression: `{Entity}` and `{operation}` are words, `{role}` a
// role id, and any other placeholder (`{who}`, `{label}`, `{state}`, `{code}`) a quoted value.
function phraseRegex(pattern) {
  const PART = { Entity: '[A-Za-z][A-Za-z0-9]*', operation: '[a-z][A-Za-z0-9]*', role: '[a-z][A-Za-z0-9-]*' };
  const body = pattern.split(/(\{[A-Za-z]+\})/).map((part) => {
    const m = part.match(/^\{([A-Za-z]+)\}$/);
    return m ? `(?:${PART[m[1]] || '"[^"]*"'})` : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  return new RegExp(`^${body}$`);
}

/**
 * What a step does to an entity, by the vocabulary: the phrase's `operation` (a fixed name, or
 * `{operation}` taken from the step) on the step's `{Entity}`, and whether the phrase proves a
 * refusal (`refusal: true`), whether it acts through the pages (`surface: "ui"`), and the page its
 * `{page}` names. Returns (keyword, text) → { phrase, entity, operation, refusal, surface, page } or null.
 */
export function vocabularyParser(vocabulary) {
  const PART = { Entity: '[A-Za-z][A-Za-z0-9]*', operation: '[a-z][A-Za-z0-9]*', role: '[a-z][A-Za-z0-9-]*' };
  const phrases = Object.entries(vocabulary?.steps || {}).map(([id, s]) => {
    const names = [];
    const body = String(s.pattern || '').split(/(\{[A-Za-z]+\})/).map((part) => {
      const m = part.match(/^\{([A-Za-z]+)\}$/);
      if (!m) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      names.push(m[1]);
      return `(${PART[m[1]] || '"[^"]*"'})`;
    }).join('');
    return { id, step: s, names, re: new RegExp(`^${body}$`) };
  });
  return (keyword, text) => {
    for (const p of phrases) {
      if (p.step.keyword !== keyword) continue;
      const m = text.match(p.re);
      if (!m) continue;
      const values = {};
      p.names.forEach((n, i) => { if (!(n in values)) values[n] = m[i + 1]; });
      const op = p.step.operation === '{operation}' ? values.operation : p.step.operation || null;
      // surface: "ui" marks a phrase acting through the pages (end-to-end), else it acts through the API;
      // a {page} placeholder names the page, as the application's implementation map names it.
      const page = values.page ? values.page.replace(/^"|"$/g, '') : null;
      return { phrase: p.id, entity: values.Entity || null, operation: op, refusal: Boolean(p.step.refusal), surface: p.step.surface === 'ui' ? 'ui' : 'api', page };
    }
    return null;
  };
}

/** The phrase a step is, by its keyword (Given/When/Then, after And/But are resolved) and text: its id, or null. */
export function vocabularyMatcher(vocabulary) {
  const phrases = Object.entries(vocabulary?.steps || {}).map(([id, s]) => ({ id, keyword: s.keyword, re: phraseRegex(String(s.pattern || '')) }));
  return (keyword, text) => phrases.find((p) => p.keyword === keyword && p.re.test(text))?.id ?? null;
}

/** The steps of the features that are not phrases of the vocabulary: [{ file, line, keyword, text }]. */
export function unknownSteps(features, vocabulary) {
  const phraseOf = vocabularyMatcher(vocabulary);
  const out = [];
  for (const file of features) {
    let last = 'Given';
    read(file).split('\n').forEach((line, i) => {
      const m = line.match(/^\s*(Given|When|Then|And|But)\s+(.+?)\s*$/);
      if (!m) return;
      const keyword = m[1] === 'And' || m[1] === 'But' ? last : m[1];
      last = keyword;
      if (!phraseOf(keyword, m[2])) out.push({ file, line: i + 1, keyword, text: m[2] });
    });
  }
  return out;
}

/** Runs the UI check over a project's use cases and tests. Returns { status, detail, useCases: [{ title, file, tag, covered, missing }], pageSpecs }. */
export function analyzeUi({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const files = useCaseFiles(specs);
  const pagesDir = path.join(specs, 'design', 'pages');
  const pageSpecs = fs.existsSync(pagesDir) ? fs.readdirSync(pagesDir).filter((f) => f.endsWith('.md') && f !== 'README.md') : [];
  if (!files.length) return { status: 'passed', detail: 'no use cases', useCases: [], pageSpecs };

  // An entity's name (as its spec titles it) to its file name, the tag's first part.
  const entitySlug = new Map();
  const names = new Map();
  for (const file of entityFiles(specs)) {
    const text = read(file);
    const name = text.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '') || path.basename(file, '.md');
    entitySlug.set(name, path.basename(file, '.md'));
    names.set(path.resolve(file).toLowerCase(), name);
  }
  const tags = scenarioTags(path.resolve(project, manifest.app || 'app'));
  const useCases = files.map((file) => {
    const uc = readUseCase(file, names);
    const tag = path.basename(file, '.md');
    const ops = [...new Set(uc.operations.filter((o) => o.operation !== 'read').map((o) => `${entitySlug.get(o.entity) || slug(o.entity)}.${slug(o.operation)}`))];
    const missing = tags.has(tag) ? [] : ops.filter((op) => !tags.has(op));
    return { title: uc.title, file, tag, operations: ops, covered: tags.has(tag) || (ops.length > 0 && !missing.length), missing };
  });
  const uncovered = useCases.filter((u) => !u.covered);
  // Each guard the designs name, proven refused by a scenario tagged @rule:<rule>.
  const guards = new Map();
  for (const d of readDesigns(specs)) for (const [entity, e] of Object.entries(d.entities || {})) for (const [op, applied] of Object.entries(e?.operations || {})) {
    const rule = applied?.guard?.rule;
    if (!rule) continue;
    const tag = `rule:${slug(rule)}`;
    if (!guards.has(tag)) guards.set(tag, { rule, tag, on: [] });
    guards.get(tag).on.push(`${entity}.${op}`);
  }
  const rules = [...guards.values()].map((g) => ({ ...g, covered: tags.has(g.tag) }));
  const unprovenRules = rules.filter((r) => !r.covered);
  // Every step a phrase of the vocabulary, when there is one.
  const vocabularyFile = path.join(specs, 'design', 'test-vocabulary.json');
  let vocabulary = null;
  try { vocabulary = fs.existsSync(vocabularyFile) ? JSON.parse(fs.readFileSync(vocabularyFile, 'utf8')) : null; } catch { vocabulary = { steps: {} }; }
  const strangers = vocabulary ? unknownSteps(featureFiles(path.resolve(project, manifest.app || 'app')), vocabulary) : [];
  const parts = [];
  if (uncovered.length) parts.push(`${uncovered.length} of ${useCases.length} use cases have no scenario proving them`);
  if (unprovenRules.length) parts.push(`${unprovenRules.length} of ${rules.length} guard rules have no rejection scenario`);
  if (strangers.length) parts.push(`${strangers.length} steps are not phrases of the test vocabulary`);
  return {
    status: parts.length ? 'failed' : 'passed',
    detail: parts.join('; ') || `${useCases.length} use cases and ${rules.length} guard rules proven by scenarios${vocabulary ? ', every step a vocabulary phrase' : ''}`,
    useCases, rules, strangers, vocabulary: Boolean(vocabulary), pageSpecs,
  };
}

/** Runs the UI check and writes its report. */
export function checkUi({ project, manifest, reportFile }) {
  const r = analyzeUi({ project, manifest });
  if (!r.useCases.length) return { status: r.status, detail: r.detail, report: null };
  const rel = (file) => path.relative(path.dirname(reportFile), file).split(path.sep).join('/');
  const uncovered = r.useCases.filter((u) => !u.covered);
  const lines = [
    '# UI and tests — use cases and rules proven by scenarios', '',
    'Pages are generated from the requirements by the UI conventions, so the UI is checked by what users can do: every use case is proven by a test scenario tagged with the use case (`@<use-case>`), or by a scenario for each operation it invokes (`@<entity>.<operation>`).', '',
    `**${r.status === 'passed' ? 'Proven' : 'Not proven'}.** ${r.detail}.`, '',
    '| Use case | Tag | Proven by |', '|---|---|---|',
    ...r.useCases.map((u) => `| [${u.title}](${rel(u.file)}) | \`@${u.tag}\` | ${u.covered ? '✅ ' + (u.missing.length || !u.operations.length ? 'its scenario' : 'its operations\' scenarios') : `❌ missing ${u.missing.map((m) => `\`@${m}\``).join(', ') || 'a scenario'}`} |`),
    '',
    ...(uncovered.length ? ['## Not proven', '', ...uncovered.map((u) => `- **${u.title}**: tag a scenario \`@${u.tag}\`, or one for each of ${u.missing.map((m) => `\`@${m}\``).join(', ') || 'its operations'}.`), ''] : []),
    ...(r.rules.length ? ['## Guard rules', '', 'Each guard a capability design names is proven refused by a scenario tagged `@rule:<rule>`.', '', '| Rule | Guards | Proven by |', '|---|---|---|',
      ...r.rules.map((g) => `| ${g.rule} | ${g.on.map((o) => `\`${o}\``).join(', ')} | ${g.covered ? `✅ \`@${g.tag}\`` : `❌ tag a rejection scenario \`@${g.tag}\``} |`), ''] : []),
    ...(r.strangers.length ? ['## Steps outside the test vocabulary', '', 'Write each step as a phrase of `specs/design/test-vocabulary.json`, or add the phrase there, with its meaning and its one implementation.', '',
      ...r.strangers.slice(0, 50).map((x) => `- \`${rel(x.file)}:${x.line}\`: ${x.keyword} ${x.text}`), ''] : []),
    ...(r.pageSpecs.length ? ['## Page specifications no longer used', '', `\`specs/design/pages/\` holds ${r.pageSpecs.length} page specification${r.pageSpecs.length === 1 ? '' : 's'}. Pages are generated from the requirements now (Method 0.3.61); remove them, and record any choice they hold that the conventions do not make as a design decision.`, ''] : []),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return { status: r.status, detail: r.detail, report: reportFile };
}
