// Runs the Features' checks (feature-verification-proposal.md). Each Verify item in the compiled
// catalogue says how it is proved: `check` (Gherkin-like steps, or a short JavaScript block),
// `test`, `lint`, or `ask`; one with no route is unproved. The steps' meaning is the Method's step
// vocabulary (method/verification/steps.mjs); the tools hold no rule. A check reads only the facts
// (check-facts.mjs).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { loadFacts } from './check-facts.mjs';
import { knowledgeRoot } from '../paths.mjs';

const KEYWORD = /^(Given|Then|And|But)\s+/;

/** The step vocabulary: [{ given, pattern, regex, run }], from the Method's steps.mjs. */
export async function loadSteps(methodDir) {
  const file = path.join(methodDir, 'verification', 'steps.mjs');
  if (!fs.existsSync(file)) return [];
  const { steps } = await import(pathToFileURL(file).href);
  return steps.map((s) => {
    const names = [...s.pattern.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    const body = s.pattern.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)');
    return { ...s, names, regex: new RegExp(`^${body}$`) };
  });
}

/** The step a line of a check means, with its arguments, or null. */
export function matchStep(line, steps) {
  const given = /^Given\s+/.test(line);
  const text = line.replace(KEYWORD, '').trim();
  for (const s of steps) {
    if (Boolean(s.given) !== given) continue;
    const m = text.match(s.regex);
    if (m) return { step: s, args: m.slice(1) };
  }
  return null;
}

/** Runs a short JavaScript check in a sandbox that sees only the facts; returns its failures. */
function runJs(js, facts) {
  const failures = [];
  const assert = (ok, message) => { if (!ok) failures.push(String(message || 'a condition does not hold')); };
  vm.runInNewContext(js, { ...facts, facts, assert }, { timeout: 2000 });
  return failures;
}

// What a step returns: a list of failures (each a sentence, or { short: true, text } for work not yet
// done rather than something wrong), or an object { failures, missing, count: { have, want, unit },
// detail } when it also says there is nothing to check yet (`missing`), or measures (`count`).
function stepResult(out) {
  if (Array.isArray(out) || out == null) return { failures: out || [] };
  return { failures: out.failures || [], missing: out.missing || null, count: out.count || null, detail: out.detail || null, report: out.report || null, present: Boolean(out.present), status: out.status || null };
}

/**
 * Runs one check: passed, partial (only short failures), missing (nothing to check yet), failed,
 * not-applicable (a Given that does not hold), or error. Returns { status, failures, count, detail }.
 */
export function runCheck(check, steps, facts) {
  try {
    if (check.js) { const failures = runJs(check.js, facts); return { status: failures.length ? 'failed' : 'passed', failures }; }
    const failures = [];
    let missing = null, count = null, detail = null, report = null, present = false, forced = null;
    for (const line of check.steps || []) {
      const hit = matchStep(line, steps);
      if (!hit) return { status: 'error', failures: [`no step in the vocabulary means "${line}"`] };
      if (hit.step.given) {
        if (hit.step.run(facts, ...hit.args)) continue;
        // A Given that names something not there yet (no entities, no migration run) is missing, not inapplicable.
        if (hit.step.missing) return { status: 'missing', failures: [], detail: typeof hit.step.missing === 'string' ? hit.step.missing : line.replace(KEYWORD, '') };
        return { status: 'not-applicable', failures: [`not applicable: ${line.replace(KEYWORD, '')}`] };
      }
      const r = stepResult(hit.step.run(facts, ...hit.args));
      failures.push(...r.failures);
      missing ||= r.missing; count ||= r.count; detail ||= r.detail; report ||= r.report; present ||= r.present; forced ||= r.status;
    }
    const short = failures.filter((f) => f && typeof f === 'object' && f.short);
    const texts = failures.map((f) => (f && typeof f === 'object' ? f.text : f));
    // `present`: the thing is there, and nothing about it is measured (a page set recorded, a report written).
    // A step may say the status outright (`skipped`: not run, because what it needs failed).
    const status = failures.length > short.length ? 'failed' : forced || (short.length ? 'partial' : missing ? 'missing' : present ? 'present' : 'passed');
    return { status, failures: texts, count, detail: detail || missing, report };
  } catch (e) {
    return { status: 'error', failures: [`the check stopped: ${e.message}`] };
  }
}

// A Check's short id, the part after its Feature: `designs-use-catalog` of `design-in-catalog-terms/designs-use-catalog`.
const shortId = (id) => String(id).split('/').pop();

/**
 * A `lint` Check, from the application's lint report (SARIF): passed when a rule tagged for it
 * (`mde:<check>` in the rule's tags) reports nothing, failed with each result's place otherwise,
 * missing when there is no report or no rule tagged for it. Suppressed results are said.
 */
function lintResult(check, lint) {
  if (!lint) return { status: 'missing', failures: [], detail: 'no lint report (evidence/tests/lint.sarif): `mde:lint` writes it' };
  const tag = `mde:${shortId(check.id)}`;
  const rules = lint.rules.filter((r) => r.tags.includes(tag) || r.tags.includes(`mde:${check.id}`));
  if (!rules.length) return { status: 'missing', failures: [], detail: `no lint rule is tagged \`${tag}\`` };
  const ids = new Set(rules.map((r) => r.id));
  const hits = lint.results.filter((x) => ids.has(x.ruleId));
  const open = hits.filter((x) => !x.suppressed), suppressed = hits.length - open.length;
  return { status: open.length ? 'failed' : 'passed', failures: open.map((x) => `${x.where}: ${x.message}`),
    detail: `${rules.map((r) => r.id).join(', ')}: ${open.length ? `${open.length} finding${open.length === 1 ? '' : 's'}` : 'no finding'}${suppressed ? `, ${suppressed} suppressed` : ''}` };
}

/** A `test` Check, from the last test report: a scenario tagged `@feature:<feature>/<check>`, passing. */
function testResult(check, tests) {
  const tag = `@feature:${check.feature}/${shortId(check.id)}`;
  const proving = (tests?.scenarios || []).filter((x) => x.tags.includes(tag));
  if (!proving.length) return { status: 'missing', failures: [], detail: `no scenario is tagged \`${tag}\`` };
  const failing = proving.filter((x) => x.status !== 'passed');
  return { status: failing.length ? 'failed' : 'passed', failures: failing.map((x) => `${x.file}:${x.line} ${x.name}: ${x.status}`), detail: `${proving.length - failing.length} of ${proving.length} scenarios tagged \`${tag}\` pass` };
}

/** An `ask` Check, from the agent's recorded answer (evidence/checks/answers.json): its verdict, with its reasons. */
function askResult(check, answers) {
  const a = answers?.[check.id] || answers?.[shortId(check.id)];
  if (!a) return { status: 'missing', failures: [], detail: 'not answered yet: the agent records its judgment, with its reasons, in evidence/checks/answers.json' };
  const holds = /^(holds|yes|passed|true)$/i.test(String(a.verdict ?? ''));
  return { status: holds ? 'passed' : 'failed', failures: holds ? [] : [a.reasons || 'judged not to hold'], detail: `${holds ? 'Holds' : 'Does not hold'}, judged${a.by ? ` by ${a.by}` : ''}${a.at ? ` on ${a.at}` : ''}${a.reasons ? `: ${a.reasons}` : ''}` };
}

/**
 * Every Check of the compiled catalogue, with how it is proved and its result: a `check` by its
 * steps; a `lint`, `test`, or `ask` Check from the lint report, the test report, or the recorded
 * answers; one with no route is unproved. `extra` adds facts the caller measured (mde verify: this
 * run's scripts, coverage, diagrams). Returns { results: [{ id, feature, target, route, text, measures, status, failures, count, detail }], steps }.
 */
export async function runFeatureChecks({ project, manifest = {}, methodDir, extra = {} }) {
  // The application's own Method copy; without one (or one from before the catalogue), the Method these tools ship.
  // A Method copy from before Checks had routes proves nothing by them: its application is checked by the Method these tools ship, until `mde update`.
  const routed = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'targets', 'catalogue.json'), 'utf8')).some((t) => (t.checks || []).some((c) => c.route)); } catch { return false; } };
  if (!methodDir || !routed(methodDir)) methodDir = path.join(knowledgeRoot, 'method');
  const catalogue = JSON.parse(fs.readFileSync(path.join(methodDir, 'targets', 'catalogue.json'), 'utf8'));
  const steps = await loadSteps(methodDir);
  const loaded = await loadFacts({ project, manifest, methodDir });
  // What the caller measured joins the facts; its `runs` (this run's scripts) join the runs read from disk.
  const facts = { ...loaded, ...extra, runs: { ...loaded.runs, ...(extra.runs || {}) } };
  const results = [];
  for (const target of catalogue) for (const c of target.checks || []) {
    const base = { id: c.id, feature: c.feature, target: c.target || target.id, route: c.route || null, text: c.text, measures: c.measures || [] };
    // A test, lint, or ask Check may carry Given lines: when one does not hold, it does not apply.
    const given = c.route !== 'check' && c.steps?.length ? runCheck({ steps: c.steps.filter((l) => /^Given\s/.test(l)) }, steps, facts) : null;
    const r = given && given.status !== 'passed' ? given
      : c.route === 'check' ? runCheck(c, steps, facts)
      : c.route === 'lint' ? lintResult(c, facts.lint)
      : c.route === 'test' ? testResult(c, facts.tests)
      : c.route === 'ask' ? askResult(c, facts.answers)
      : { status: 'unproved', failures: [] };
    results.push({ ...base, count: null, detail: null, ...r });
  }
  return { results, steps };
}

/**
 * Each Evidence row the Checks measure ("(`mde verify`, <Title> row)"), from their results: failed
 * when one fails or cannot run, partial when one is short, missing when one has nothing to check yet,
 * passed otherwise (a check not applicable is no failure, and is said). Returns Map(rowId -> { status, detail, count }).
 */
export function rowResults(results, rows) {
  const out = new Map();
  // Rows sharing a title (an OKF compliance row per Target) are told apart by the check's Target.
  const titled = (title) => [...rows.values()].filter((x) => x.title === title);
  const measures = (r, row) => (r.measures || []).includes(row.title) && (titled(row.title).length === 1 || row.target === r.target);
  for (const row of rows.values()) {
    const by = results.filter((r) => r.route && r.status !== 'unproved' && measures(r, row));
    // A row none of whose checks applies (no user interface, no database) is not part of this application's Evidence.
    if (!by.length || by.every((r) => r.status === 'not-applicable')) continue;
    const of = (...s) => by.filter((r) => s.includes(r.status));
    const failing = of('failed', 'error'), partial = of('partial'), missing = of('missing'), skipped = of('skipped'), na = of('not-applicable');
    const first = (list) => list[0].failures[0] || list[0].detail || '';
    const held = by.filter((r) => r.status === 'passed' || r.status === 'present');
    const status = failing.length ? 'failed' : skipped.length ? 'skipped' : partial.length ? 'partial' : missing.length ? 'missing' : held.length && held.every((r) => r.status === 'present') ? 'present' : 'passed';
    // What is wrong comes first; that more is wrong is said by the ellipsis, and the report lists it all.
    const detail = failing.length ? first(failing) + (new Set(failing.flatMap((r) => r.failures)).size > 1 ? '; …' : '')
      : skipped.length ? skipped[0].detail
      : partial.length ? first(partial) + (partial[0].failures.length > 1 ? '; …' : '')
      : missing.length ? missing[0].detail
      : by.length - na.length ? (by.find((r) => r.detail && (r.status === 'passed' || r.status === 'present'))?.detail || `${by.length - na.length} check${by.length - na.length === 1 ? '' : 's'} hold${by.length - na.length === 1 ? 's' : ''}`) + (na.length ? `; ${na.length} not applicable` : '')
      : `not applicable: ${na[0].failures[0]?.replace(/^not applicable: /, '') || ''}`;
    out.set(row.id, { status, detail, count: by.find((r) => r.count)?.count || null, report: by.find((r) => r.report)?.report || null });
  }
  return out;
}

/** The checks report, as Markdown: the machine checks with their results, then how many are proved otherwise or not at all. */
export function renderChecks(results) {
  const icon = { passed: '✅', partial: '🟡', missing: '➖', failed: '❌', 'not-applicable': '◻️', error: '⚠️' };
  const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const lines = ['# Feature checks', '', 'Each Check of the Features, proved as its route says: `check` by its steps over the facts, `test` by a tagged scenario, `lint` by a tagged lint rule, `ask` by the agent\'s recorded judgment (`mde check`).', ''];
  for (const route of ['check', 'test', 'lint', 'ask']) {
    const rs = results.filter((r) => r.route === route);
    if (!rs.length) continue;
    lines.push(`## By ${route}`, '', '| Check | Target | Result |', '|---|---|---|');
    for (const r of rs) {
      const said = r.failures.length ? `: ${r.failures.slice(0, 5).join('; ')}${r.failures.length > 5 ? `; and ${r.failures.length - 5} more` : ''}` : r.detail ? `: ${r.detail}` : '';
      lines.push(`| \`${r.id}\` | ${r.target} | ${icon[r.status] || ''} ${r.status}${cell(said)} |`);
    }
    lines.push('');
  }
  const unproved = results.filter((r) => r.status === 'unproved');
  lines.push(`**Unproved** (no route yet): ${unproved.length}.`, '');
  return lines.join('\n');
}
