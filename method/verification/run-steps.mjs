// Steps about the application as it runs, from what it leaves behind: its scripts, its logs, its test
// reports, the migration and seed reports, the screenshots, its configuration files, and what is built
// and tested (the coverage the tools measure). Nothing here reads source code. Part of the step
// vocabulary (steps.mjs).

const list = (xs) => xs.join(', ');
const lastExit = (text) => { const m = [...String(text).matchAll(/\bexit:?\s*(-?\d+)\b/gi)]; return m.length ? Number(m[m.length - 1][1]) : null; };
// A share against its want: passed at or above it, partial below, missing when nothing is measured.
const graded = (have, want) => (!want || have == null ? 'missing' : have >= want ? 'passed' : 'partial');
const share = (pct, want) => (pct == null ? `not measured (want ${want}%)` : `${Math.round(pct)}% of its lines (want ${want}%)`);
const ROLES = ['mde:install', 'mde:build', 'mde:test', 'mde:start', 'mde:health'];
const STACK_PACKAGES = {
  nestjs: ['@nestjs/core'], express: ['express'], fastify: ['fastify'], hono: ['hono'],
  postgres: ['pg', 'postgres'], postgresql: ['pg', 'postgres'], mysql: ['mysql2', 'mysql'], sqlite: ['better-sqlite3', 'sqlite3'],
  react: ['react'], vue: ['vue'], angular: ['@angular/core'], svelte: ['svelte'],
  carbon: ['@carbon/react', '@carbon/web-components', 'carbon-components'], vite: ['vite'], typescript: ['typescript'],
  vitest: ['vitest'], jest: ['jest'], playwright: ['@playwright/test', 'playwright'],
};
// A graded measure as a step's result: its status (missing, partial, passed), its detail, and its count.
const measure = (status, detail, count, report = null) => ({ status: status === 'passed' ? null : status === 'missing' ? null : status, ...(status === 'missing' ? { missing: detail } : {}), detail, count, report });
const ui = (facts) => facts.app.hasUserInterface;
const pages = (facts) => facts.runs.coverage?.pages;
const api = (facts) => facts.runs.coverage?.api;

export const steps = [
  // ---- Conditions ----
  { given: true, pattern: 'the application declares a database', run: (facts) => facts.app.declaresDatabase },
  { given: true, missing: 'no backend source yet', pattern: 'the application has backend source', run: (facts) => Boolean(facts.app.backendSource) },

  // ---- Build and tests (this run's scripts, as mde verify gives them) ----
  {
    pattern: 'the last `{role}` must have passed',
    run: (facts, role) => {
      const r = facts.runs.script?.[role];
      if (!r) return { missing: `not run: \`mde verify\` runs \`${role}\`` };
      const counts = facts.runs.tests, parts = facts.runs.build.parts;
      const count = role === 'mde:build' && parts ? { have: r.status === 'passed' ? parts.length : 0, want: parts.length, unit: parts.length === 1 ? 'part built' : 'parts built' }
        : role === 'mde:test' && counts.length ? { have: counts.reduce((n, s) => n + s.passed, 0), want: counts.reduce((n, s) => n + s.passed + s.failed + s.skipped, 0), unit: 'tests passed' } : null;
      if (r.status === 'failed') return { failures: [r.detail], count, report: r.log };
      if (r.status === 'passed') return { detail: r.detail, count, report: r.log };
      return { status: r.status, detail: r.detail, count, ...(r.status === 'missing' ? { missing: r.detail } : {}) };
    },
  },

  // ---- Persistence ----
  {
    pattern: 'the last migration run must have passed, its log holding that run only',
    run: (facts) => {
      const m = facts.runs.migration;
      if (!m.exists) return { missing: 'No migration log (tests/logs/migrate.log)' };
      if (m.exit !== 0) return [m.exit == null ? 'The log does not say how the run ended' : `The last run exited ${m.exit}`];
      if (m.runs > 1) return { failures: [{ short: true, text: `The last run passed, but the log holds ${m.runs} runs: each run replaces it` }], report: m.file };
      return { detail: 'The last run passed', report: m.file };
    },
  },
  {
    pattern: 'the last seed must have loaded every entity in scope',
    run: (facts) => {
      const s = facts.runs.seed;
      if (!s.reported) return { missing: 'Not reported by the application (built/seed.json)' };
      const st = graded(s.seeded.length, s.want.length);
      return measure(st, s.empty.length ? `Empty: ${list(s.empty)}` : `Every entity seeded${s.producedAt ? `, ${s.producedAt}` : ''}`, { have: s.seeded.length, want: s.want.length, unit: 'entities seeded' }, s.file);
    },
  },
  {
    pattern: "every `entity`'s writes must be read back from the database by a passing test",
    run: (facts) => {
      const key = (x) => String(x).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const all = [...facts.requirements.entities.keys()];
      if (!all.length) return { missing: 'no entities yet' };
      const checked = all.filter((e) => facts.runs.storage.checked.includes(key(e))), failing = all.filter((e) => facts.runs.storage.failing.includes(key(e)));
      const missing = all.filter((e) => !checked.includes(e) && !failing.includes(e));
      const count = { have: checked.length, want: all.length, unit: 'entities' };
      if (failing.length) return { failures: [`a test finds the stored record differs for ${list(failing)}`], count };
      const detail = `${checked.length} of ${all.length} entities read back from the database by a passing test${checked.length ? ` (${list(checked)})` : ''}${missing.length ? `; not yet: ${list(missing)}` : ''}`;
      if (!checked.length) return { failures: [detail], count };
      return { failures: missing.length ? [{ short: true, text: detail }] : [], detail, count };
    },
  },

  // ---- What is built and tested ----
  {
    pattern: 'every requirement the API realizes must be built',
    run: (facts) => { const a = api(facts); if (!a) return { missing: 'not measured yet' }; return measure(graded(a.built, a.want), a.detail, { have: a.built, want: a.want, unit: 'requirements' }, 'evidence/coverage/api.md'); },
  },
  {
    pattern: 'every requirement the API realizes must be tested',
    run: (facts) => { const a = api(facts); if (!a) return { missing: 'not measured yet' }; return a.status === 'failed' ? { failures: [a.detail], count: { have: a.tested, want: a.want, unit: 'requirements' } } : measure(a.status, a.detail, { have: a.tested, want: a.want, unit: 'requirements' }, 'evidence/coverage/api.md'); },
  },
  {
    pattern: "the tests must exercise the {part}'s code lines to the threshold",
    run: (facts, part) => {
      const c = part === 'backend' ? api(facts) : pages(facts);
      if (!c) return { missing: 'not measured yet' };
      return measure(graded(c.exercised, c.threshold), share(c.exercised, c.threshold), { text: share(c.exercised, c.threshold) }, `evidence/coverage/${part === 'backend' ? 'api' : 'pages'}.md`);
    },
  },
  {
    pattern: 'every page reported must be built on the real API',
    run: (facts) => {
      const p = pages(facts);
      if (!p?.mapped) return ui(facts) ? [p?.detail || 'The application does not report its pages yet'] : { missing: p?.detail || 'The application does not report its pages yet', count: { text: 'not reported by the application' } };
      return measure(graded(p.built, p.listed), p.detail, { have: p.built, want: p.listed, unit: 'pages on the real API' }, 'evidence/coverage/pages.md');
    },
  },
  {
    pattern: 'every entity, operation, and use case of the Specs must be on a page',
    run: (facts) => {
      const p = pages(facts);
      if (!p?.mapped) return ui(facts) ? [p?.detail || 'The application does not report its pages yet'] : { missing: p?.detail || 'The application does not report its pages yet', count: { text: 'not reported by the application' } };
      const all = p.entities.on === p.entities.want && p.operations.on === p.operations.want && p.useCases.on === p.useCases.want;
      const text = [[p.entities.on, p.entities.want, 'entities'], [p.operations.on, p.operations.want, 'operations'], [p.useCases.on, p.useCases.want, 'use cases']].filter(([, w]) => w).map(([h, w, u]) => `${h} of ${w} ${u} (${Math.round((100 * h) / w)}%)`).join(' · ');
      return { failures: all ? [] : [{ short: true, text: p.detail }], detail: p.detail, count: { text }, report: 'evidence/coverage/pages.md' };
    },
  },
  {
    pattern: 'every page reported must be tested in the browser',
    run: (facts) => {
      const p = pages(facts);
      if (!p?.mapped) return ui(facts) ? [p?.detail || 'The application does not report its pages yet'] : { missing: p?.detail || 'The application does not report its pages yet', count: { text: 'not reported by the application' } };
      if (ui(facts) && !p.tested) return { failures: [p.detail], count: { have: 0, want: p.listed, unit: 'pages' } };
      return measure(graded(p.tested, p.listed), p.detail, { have: p.tested, want: p.listed, unit: 'pages' }, 'evidence/coverage/pages.md');
    },
  },
  {
    pattern: 'every operation must be tested through a page',
    run: (facts) => {
      const p = pages(facts);
      if (!p) return { missing: 'not measured yet' };
      const count = { have: p.operations.tested, want: p.operations.want, unit: 'operations' };
      if (ui(facts) && (!p.mapped || !p.operations.tested)) return { failures: [p.detail], count };
      return measure(graded(p.operations.tested, p.operations.want), p.detail, count, 'evidence/coverage/pages.md');
    },
  },
  {
    pattern: 'every browser scenario must leave its screenshots',
    run: (facts) => {
      const shots = facts.runs.screenshots;
      const browser = facts.runs.tests.filter((s) => s.browser).reduce((n, s) => n + s.passed + s.failed + s.skipped, 0);
      const detail = `${shots.images} screenshots from ${shots.scenarios} scenarios`;
      if (!browser) return { failures: [detail], count: { text: 'no browser scenarios ran' } };
      return measure(graded(shots.scenarios, browser), detail, { have: shots.scenarios, want: browser, unit: 'browser scenarios with screenshots' }, 'evidence/tests/e2e.md');
    },
  },
  {
    pattern: 'every `use-case` and every business rule must be proven by a scenario',
    run: (facts) => {
      const tags = new Set(facts.tests.tags);
      const u = facts.runs.unmatchedReports;
      const out = [];
      if (u.missing.length) {
        const lost = u.missing.reduce((n, m) => n + m.scenarios, 0);
        out.push(`${u.report} names ${list(u.missing.map((m) => m.uri))}, which ${u.missing.length === 1 ? "doesn't" : "don't"} exist: ${u.missing.length === 1 ? (lost === 1 ? 'its scenario is' : `its ${lost} scenarios are`) : `their ${lost} scenarios are`} not counted. Fix the path the report is written with, then run the tests again.`);
      }
      const ucs = facts.requirements.useCases;
      if (!ucs.length) return out.length ? out : { detail: 'no use cases' };
      const slug = (x) => String(x).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const fileSlug = new Map([...facts.requirements.entities].map(([n, e]) => [n, e.file.split('/').pop().replace(/\.md$/, '')]));
      // A use case is proven by a scenario tagged with it, or by one for each operation it invokes (`@<entity>.<operation>`; Read needs none).
      const uncovered = ucs.map((uc) => {
        const ops = [...new Set(uc.operations.filter((o) => !o.endsWith('.read')).map((o) => { const [e, op] = o.split('.'); return `${fileSlug.get(e) || slug(e)}.${slug(op)}`; }))];
        return { id: uc.id, missing: tags.has(uc.id) ? [] : ops.filter((op) => !tags.has(op)), covered: tags.has(uc.id) || (ops.length > 0 && ops.every((op) => tags.has(op))) };
      }).filter((u) => !u.covered);
      const unproven = facts.rules.filter((r) => !tags.has(`rule:${r.id}`));
      if (uncovered.length) out.push(`${uncovered.length} of ${ucs.length} use cases have no scenario proving them: ${uncovered.map((u) => `${u.id}: tag a scenario \`@${u.id}\`, or one for each of ${u.missing.map((m) => `\`@${m}\``).join(', ') || 'its operations'}`).join('; ')}`);
      if (unproven.length) out.push(`${unproven.length} of ${facts.rules.length} business rules have no scenario (${list(unproven.map((r) => `@rule:${r.id}`))})`);
      return out.length ? out : { detail: `${ucs.length} use cases and ${facts.rules.length} business rules proven by scenarios` };
    },
  },

  // ---- Run the application ----
  {
    pattern: 'every runtime role must be a real script, with destructive resets kept apart',
    run: (facts) => {
      const scripts = facts.runs.scripts, out = [];
      for (const role of ROLES) {
        const cmd = scripts[role];
        if (!cmd) out.push(`package.json: no \`${role}\` script`);
        else if (/^\s*(true|exit\s+0|echo\b[^&|;]*)\s*$/i.test(cmd)) out.push(`package.json: \`${role}\` does nothing (\`${cmd}\`): an unsupported role is left out, never a successful no-op`);
      }
      for (const role of ['mde:build', 'mde:test', 'mde:start', 'mde:health']) if (/\b(reset|drop|wipe|purge)\b/i.test(scripts[role] || '')) out.push(`package.json: \`${role}\` runs a destructive reset: keep it as a script of its own`);
      return out.length ? out : { detail: `${ROLES.length} roles declared` };
    },
  },
  {
    pattern: 'the last start must have succeeded, and health name the application and its dependencies',
    run: (facts) => {
      const start = facts.runs.logs['start.log'] || '', health = facts.runs.logs['health.log'] || start;
      if (!start) return { missing: 'no start log: `mde:start` leaves evidence/tests/logs/start.log, ending with its exit' };
      const name = String(facts.runs.appName), names = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '').includes(name.toLowerCase().replace(/[^a-z0-9]/g, '')) || t.toLowerCase().includes(facts.project.split(/[\\/]/).pop().toLowerCase());
      const out = [];
      if (lastExit(start) !== 0) out.push(`start.log: ${lastExit(start) === null ? 'the start log records no exit' : `the last start ended with exit ${lastExit(start)}`}`);
      if (!/health/i.test(health)) out.push('health.log: no health answer recorded');
      else {
        if (!names(health)) out.push(`health.log: the health answer does not name the application (\`${name}\`)`);
        if (facts.app.dependsOnDatabase && !/postgres|mysql|sqlite|database|\bdb\b/i.test(health)) out.push('health.log: the health answer names no database, which the application depends on');
      }
      return out.length ? out : { detail: 'started; health names the application and its dependencies' };
    },
  },
  {
    pattern: "the API suite's server log must show its requests, each with a correlation id",
    run: (facts) => {
      const log = facts.runs.serverLog;
      if (!log) return { missing: 'the API suite left no server log: set LOG_PATH to evidence/tests/api/run.log while it runs' };
      const ids = new Set([...log.text.matchAll(/"correlationId"\s*:\s*"([^"]+)"/g)].map((m) => m[1]));
      const passing = facts.tests.scenarios.filter((s) => s.status === 'passed' && !s.tags.includes('@e2e')).length;
      if (!ids.size) return [{ short: true, text: `${log.file}: no request line with a correlationId` }];
      if (passing && ids.size < passing) return [{ short: true, text: `${log.file}: ${ids.size} requests logged for ${passing} passing API scenarios: some scenarios never reached the server` }];
      return { detail: `${ids.size} requests logged, each with its correlation id` };
    },
  },
  {
    pattern: "the application's dependencies must be its stack's",
    run: (facts) => {
      if (!facts.stack?.yaml) return { missing: 'no stack declared (specs/architecture/overview.md `stack`)' };
      let checked = 0;
      const out = [];
      for (const key of ['backend', 'database', 'frontend', 'ui', 'build']) {
        const value = facts.stack.yaml.match(new RegExp(`^${key}:\\s*([\\w.-]+)`, 'm'))?.[1]?.toLowerCase();
        const wanted = value && STACK_PACKAGES[value];
        if (!wanted) continue;
        if ((key === 'frontend' || key === 'ui') && !facts.app.frontendSource) continue;
        checked++;
        if (!wanted.some((p) => facts.deps.includes(p))) out.push(`${key}: ${value}: the stack \`${facts.stack.name}\` declares ${key} \`${value}\`, but no package.json depends on ${wanted.map((p) => `\`${p}\``).join(' or ')}`);
      }
      return out.length ? out : { detail: `${checked} stack choices found among the dependencies` };
    },
  },

  // ---- Development setup ----
  {
    pattern: 'every configuration key must be listed in .env.example, and .env not tracked',
    run: (facts) => {
      const c = facts.config, out = [];
      if (!c.exampleKeys) out.push('.env.example: no `.env.example` listing the configuration');
      else for (const k of c.envKeys || []) if (!c.exampleKeys.includes(k)) out.push(`.env: \`${k}\` is not listed in .env.example`);
      if (c.envTracked) out.push(".env: `.env` is tracked by git: it is this machine's, and may hold secrets");
      return out.length ? out : { detail: 'from .env, listed in .env.example' };
    },
  },
  {
    pattern: 'every readiness log must be present and show success',
    run: (facts) => {
      const logs = facts.runs.logs, name = String(facts.runs.appName);
      const names = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '').includes(name.toLowerCase().replace(/[^a-z0-9]/g, '')) || t.toLowerCase().includes(facts.project.split(/[\\/]/).pop().toLowerCase());
      const wanted = [['env-check.log', 'configuration resolved'], ...(facts.app.dependsOnDatabase ? [['db-connect.log', 'the database is reachable'], ['migrate.log', 'migrations apply']] : []), ['health.log', 'the application started and identifies itself'], ['smoke.log', 'the smoke test passed'], ['teardown.log', 'what was started was stopped']];
      const out = [];
      for (const [file, proves] of wanted) {
        const text = logs[file];
        if (!text) { out.push({ where: file, text: `${file}: missing \`${file}\`: nothing proves ${proves}` }); continue; }
        const exit = lastExit(text);
        if (exit !== null && exit !== 0) out.push({ where: file, text: `${file}: ended with exit ${exit}` });
        else if (/\b(error|failed|refused)\b/i.test(text) && exit === null) out.push({ where: file, text: `${file}: shows an error` });
        if (file === 'db-connect.log' && !/select\s+1|round.?trip/i.test(text)) out.push({ where: file, text: `${file}: shows no round trip (\`SELECT 1\` or equivalent)` });
        if (file === 'health.log' && !names(text)) out.push({ where: file, text: `${file}: does not name the application (\`${name}\`)` });
      }
      const ok = wanted.length - new Set(out.map((p) => p.where)).size;
      return { failures: out.map((p) => p.text), detail: `${ok} of ${wanted.length} readiness logs show success` };
    },
  },
  {
    pattern: 'the pages must read from the source .env names',
    run: (facts) => {
      // One data-access module serves both sources; .env alone chooses (data-source-switch).
      const source = (facts.config.env.SERVER_SOURCE || '').toLowerCase() || null;
      if (source && !['api', 'runtime'].includes(source)) return [`SERVER_SOURCE=${source} in .env: it must be api (the application's own backend) or runtime (the MDE runtime)`];
      if (!source) return [{ short: true, text: `SERVER_SOURCE is not declared in .env (${facts.app.ownBackend ? "api, the application's own backend, " : ''}or runtime)` }];
      return { detail: `SERVER_SOURCE=${source}${facts.config.env.API_BASE ? `, API_BASE=${facts.config.env.API_BASE}` : ''}` };
    },
  },
];
