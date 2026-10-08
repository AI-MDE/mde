// The Terms check of `mde verify` (method feature engineering-for-reuse): every design term the
// application applies is
//
//   - described: its `description` says, in plain words, what it gives;
//   - implemented once: its `implementedBy` names a file that exists;
//   - verified: at least one scenario tagged `@term:<id>` exercises it, and every such scenario
//     passed in the last test report (a scenario the report does not have is not run).
//
// Before the backend exists there is nothing to check; the terms are still listed, for the
// Workbench's catalog reader.
import fs from 'node:fs';
import path from 'node:path';
import { readCatalog, readDesigns } from './design-model.mjs';
import { scenariosWithResults } from './scenarios.mjs';
import { readFeatureCatalog, provesOf } from './feature-catalog.mjs';

/** Where each term is applied: Map(id → ["default", "Entity", "Entity.operation", …]). */
export function appliedTerms(catalog, designs) {
  const where = new Map();
  const add = (id, at) => where.set(id, [...(where.get(id) || []), at]);
  for (const ids of Object.values(catalog?.defaults || {})) for (const id of ids) add(id, 'default');
  for (const d of designs) for (const [name, e] of Object.entries(d.entities || {})) {
    for (const id of Object.keys(e?.terms || {})) add(id, name);
    for (const [op, applied] of Object.entries(e?.operations || {})) for (const id of Object.keys(applied || {})) add(id, `${name}.${op}`);
  }
  return where;
}

/** A term's verification from its scenarios: passed (all passed), failed (any failed), not-run, or none. */
function verification(scenarios) {
  if (!scenarios.length) return 'none';
  if (scenarios.some((s) => s.status !== 'passed' && s.status !== 'not-run')) return 'failed';
  if (scenarios.some((s) => s.status === 'not-run')) return 'not-run';
  return 'passed';
}

/**
 * Every catalog term with its state: { id, appliesTo, description, means, implementedBy, implemented,
 * appliedBy, scenarios: [{ file, line, name, status }], verified, problems }. Problems are listed
 * only for applied terms.
 */
export function analyzeTerms({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const app = path.resolve(project, manifest.app || 'app');
  const catalog = readCatalog(specs);
  const applied = appliedTerms(catalog, readDesigns(specs));
  const { at, scenarios } = scenariosWithResults(project, manifest);
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const fc = readFeatureCatalog(project, manifest);
  // The design vocabulary (guard, sets, unique…) is not a Feature: the operations and the schema prove it, not this.
  const ids = [...new Set([...Object.keys(catalog?.terms || {}), ...applied.keys()])].filter((id) => catalog?.terms?.[id]?.source !== 'vocabulary' && !fc.vocabulary.has(id)).sort();
  const terms = ids.map((id) => {
    const t = catalog?.terms?.[id] || {};
    const implemented = Boolean(t.implementedBy) && fs.existsSync(path.resolve(project, t.implementedBy));
    const verifying = scenarios.filter((s) => provesOf(s.tags, id, fc).feature).map((s) => ({ file: rel(s.file), line: s.line, name: s.name, status: s.status }));
    const verified = verification(verifying);
    const problems = [];
    if (applied.has(id)) {
      if (!catalog?.terms?.[id]) problems.push('not in the catalog');
      if (!String(t.description || '').trim()) problems.push('no description');
      if (!implemented) problems.push(t.implementedBy ? `${t.implementedBy} does not exist` : 'no implementedBy');
      if (verified === 'none') problems.push(`no scenario tagged @feature:${id}/<promise>`);
      else if (verified === 'failed') problems.push('a verifying scenario failed');
      else if (verified === 'not-run') problems.push('a verifying scenario has not run');
    }
    return { id, appliesTo: t.appliesTo || null, description: t.description || null, means: t.means || null, implementedBy: t.implementedBy || null, implemented, appliedBy: applied.get(id) || [], scenarios: verifying, verified, problems };
  });
  const backend = [path.join(app, 'backend', 'src'), path.join(app, 'server', 'src'), path.join(app, 'src')].some((d) => fs.existsSync(d));
  const used = terms.filter((t) => t.appliedBy.length);
  if (!backend) return { status: 'passed', detail: 'no backend yet', terms, reportAt: at };
  const count = (p) => used.filter((t) => t.problems.some((x) => p.test(x))).length;
  const parts = [];
  const undescribed = count(/^no description/), unimplemented = count(/implementedBy|does not exist|not in the catalog/), unverified = count(/scenario/);
  if (undescribed) parts.push(`${undescribed} not described`);
  if (unimplemented) parts.push(`${unimplemented} not implemented`);
  if (unverified) parts.push(`${unverified} not verified`);
  const proving = new Set(used.flatMap((t) => t.scenarios.map((s) => `${s.file}:${s.line}`))).size;
  return {
    status: parts.length ? 'failed' : 'passed',
    detail: parts.length ? `of ${used.length} applied terms, ${parts.join(', ')}` : `${used.length} applied terms described, implemented, and verified by ${proving} passing scenarios`,
    terms, reportAt: at,
  };
}

const VERIFIED = { passed: '✅ passed', failed: '❌ failed', 'not-run': '⏸️ not run', none: '❌ none' };

/** Runs the Terms check and writes its report. */
export function checkTerms({ project, manifest, reportFile }) {
  const r = analyzeTerms({ project, manifest });
  if (r.detail === 'no backend yet') return { status: r.status, detail: r.detail, report: null };
  const used = r.terms.filter((t) => t.appliedBy.length);
  const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const lines = [
    '# Design terms — described, implemented, verified', '',
    `**${r.status === 'passed' ? 'Agrees' : 'Disagrees'}.** ${r.detail}.`, '',
    `Every term the application applies says in plain words what it gives, is implemented once by the component its \`implementedBy\` names, and is verified by scenarios tagged \`@term:<id>\` that passed in the last test report${r.reportAt ? ` (${r.reportAt.toISOString()})` : ' (none found)'}.`, '',
    '| Term | What it gives | Implemented by | Verified by | Problems |', '|---|---|---|---|---|',
    ...used.map((t) => `| \`${t.id}\` | ${cell(t.description) || '—'} | ${t.implemented ? `\`${t.implementedBy}\`` : '❌'} | ${VERIFIED[t.verified]}${t.scenarios.length ? ` (${t.scenarios.length})` : ''} | ${cell(t.problems.join('; ')) || '—'} |`),
    '',
    ...used.filter((t) => t.scenarios.length).flatMap((t) => [`## \`${t.id}\``, '', ...t.scenarios.map((s) => `- ${VERIFIED[s.status === 'passed' ? 'passed' : s.status === 'not-run' ? 'not-run' : 'failed']} ${cell(s.name)} — \`${s.file}:${s.line}\``), '']),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return { status: r.status, detail: r.detail, report: reportFile };
}
