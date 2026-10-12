// The source and run checks of `mde verify`: what a script can prove about the application's code, the
// way it starts, and the machine it is set up on. Judging whether the code is right stays the audit's.
//
// Server (the code itself):
//   slices-and-layers   a source folder per capability; database access only in the data layer, never in routes
//   logging             one shared logger, no console output elsewhere, request lines with correlationId and principalId
//   live-slices         the API suite's captured server log shows its requests, each with a correlation id
//   stack-conformance   the dependencies are the declared stack's
//   no-placeholders     no TODO, FIXME, or "not implemented" left in shipped source
//   operation-markers   with traceability on, every entity operation marked at its route, service, and repository
// Run the application:
//   runtime-scripts     every role declared as a real script; destructive resets kept apart
//   start-and-health    the last start succeeded, and health names the application and its dependencies
//   base-path           the API base from configuration: no hard-coded /api, no fixed CORS origin
// Development setup:
//   configuration       every .env key in .env.example, .env not tracked, no port or secret written in source
//   readiness-logs      each readiness log present and showing success
//   imports-declared    every import a declared dependency
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { spawnSync } from 'node:child_process';
import { readEntities } from './design-model.mjs';
import { scenariosWithResults } from './scenarios.mjs';
import { knowledgeRoot } from '../paths.mjs';
import { result, writeCheckReport, sourceFiles } from './check-report.mjs';
import { evidenceRows } from './evidence-outline.mjs';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const readJson = (file) => { try { return JSON.parse(read(file)); } catch { return null; } };
const slug = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lastExit = (text) => { const m = [...text.matchAll(/\bexit:?\s*(-?\d+)\b/gi)]; return m.length ? Number(m[m.length - 1][1]) : null; };

// The rows this module measures, by id; their words and their Target (server, run-app, dev-setup)
// are the Method's, in those Targets' `## Evidence` tables.
export const SOURCE_ROWS = ['slices-and-layers', 'logging', 'live-slices', 'stack-conformance', 'no-placeholders', 'operation-markers', 'runtime-scripts', 'start-and-health', 'base-path', 'configuration', 'readiness-logs', 'imports-declared'];
/** A row's definition, as its Target gives it (evidenceRows); an id the Method does not define keeps its id as title. */
const rowOf = (rows) => (id) => ({ id, ...(rows.get(id) || { title: id, proves: '', target: null }) });


const ROLES = ['mde:install', 'mde:build', 'mde:test', 'mde:start', 'mde:health'];
const DB_DRIVERS = ['pg', 'postgres', 'mysql', 'mysql2', 'knex', 'typeorm', '@prisma/client', 'sqlite3', 'better-sqlite3', 'mongodb', 'mongoose', 'sequelize'];
const DATA_LAYER = /repositor|database|[\\/]db[\\/.]|[\\/]db\.|migrat|seed|schema|persistence|[\\/]store/i;
const ROUTE_FILE = /controller|routes?\.|router|handler|endpoint/i;
const STACK_PACKAGES = {
  nestjs: ['@nestjs/core'], express: ['express'], fastify: ['fastify'], hono: ['hono'],
  postgres: ['pg', 'postgres'], postgresql: ['pg', 'postgres'], mysql: ['mysql2', 'mysql'], sqlite: ['better-sqlite3', 'sqlite3'],
  react: ['react'], vue: ['vue'], angular: ['@angular/core'], svelte: ['svelte'],
  carbon: ['@carbon/react', '@carbon/web-components', 'carbon-components'], vite: ['vite'], typescript: ['typescript'],
  vitest: ['vitest'], jest: ['jest'], playwright: ['@playwright/test', 'playwright'],
};

/** Where things are: the backend's and the frontend's source, the App area, and every package.json. */
function layout(project, manifest) {
  const app = path.resolve(project, manifest.app || 'app');
  const first = (list) => list.find((d) => fs.existsSync(d)) || null;
  const backend = first([path.join(app, 'backend', 'src'), path.join(app, 'server', 'src'), path.join(app, 'api', 'src'), path.join(app, 'src')]);
  const frontend = first([path.join(app, 'frontend', 'src'), path.join(app, 'web', 'src'), path.join(app, 'ui', 'src'), path.join(app, 'client', 'src')]);
  const packages = [project, app, ...['backend', 'frontend', 'server', 'web', 'ui', 'client', 'api'].map((n) => path.join(app, n))].map((d) => path.join(d, 'package.json')).filter((f) => fs.existsSync(f));
  const deps = new Set(packages.flatMap((f) => { const p = readJson(f) || {}; return [p.name, ...Object.keys({ ...p.dependencies, ...p.devDependencies, ...p.peerDependencies, ...p.optionalDependencies })].filter(Boolean); }));
  return { app, backend, frontend, packages, deps };
}

const isTest = (f) => /[\\/](tests?|__tests__|e2e|spec)[\\/]|\.(test|spec)\.[cm]?[jt]sx?$/i.test(f);

export function analyzeSource({ project, manifest = {}, rows = evidenceRows(project, manifest) }) {
  const def = rowOf(rows);
  const specs = path.resolve(project, manifest.specs || 'specs');
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const { app, backend, frontend, deps } = layout(project, manifest);
  const backendFiles = backend ? sourceFiles(backend).filter((f) => !isTest(f)) : [];
  const frontendFiles = frontend ? sourceFiles(frontend).filter((f) => !isTest(f)) : [];
  const out = [];
  const noBackend = backend ? null : 'no backend source yet';

  // Slices and layers.
  {
    const problems = [];
    if (backend) {
      const capsDir = path.join(specs, 'requirements', 'capabilities');
      const caps = fs.existsSync(capsDir) ? fs.readdirSync(capsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
      // Each capability's folder holds its slice: a route (or controller), a service, and a
      // repository, each real code (not a placeholder) that names the capability's own entities.
      const folders = new Map(); (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory() && e.name !== 'node_modules') { const p = path.join(d, e.name); if (!folders.has(e.name.toLowerCase())) folders.set(e.name.toLowerCase(), p); walk(p); } })(backend);
      const entitiesOf = (cap) => [...readEntities(specs)].filter(([, e]) => e.capability === cap).map(([name]) => name);
      const codeLines = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => l.trim() && !/^\s*(\/\/|import\b|export\s*\{)/.test(l)).length;
      const LAYERS = [['route', /controller|routes?\.|router|handler|endpoint/i], ['service', /service/i], ['repository', /repositor/i]];
      for (const c of caps) {
        const dir = folders.get(c.toLowerCase());
        if (!dir) { problems.push({ where: c, problem: `no source folder for the capability \`${c}\` under ${rel(backend)}` }); continue; }
        const files = backendFiles.filter((f) => f.startsWith(dir + path.sep));
        const names = entitiesOf(c).flatMap((n) => [n, slug(n), n.toLowerCase()]);
        for (const [layer, re] of LAYERS) {
          const real = files.filter((f) => re.test(path.basename(f)) && codeLines(read(f)) >= 5 && (!names.length || names.some((n) => read(f).includes(n))));
          if (!real.length) problems.push({ where: rel(dir), problem: `no ${layer} in the capability \`${c}\`: its slice holds a ${layer} of its own, real code naming its entities, not a placeholder` });
        }
      }
      for (const f of backendFiles) {
        const text = read(f), name = rel(f);
        const imports = [...text.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);
        const driver = imports.find((i) => DB_DRIVERS.includes(i.split('/')[0]) || DB_DRIVERS.includes(i));
        const dbModule = imports.find((i) => i.startsWith('.') && /(^|\/)(database|db)(\.[cm]?[jt]s)?$/i.test(i));
        const sql = /['"`]\s*(SELECT\s[\s\S]{0,200}?\sFROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i.test(text);
        if (ROUTE_FILE.test(path.basename(f)) && (driver || dbModule || sql)) problems.push({ where: name, file: name, problem: `a route reaches the database (${driver ? `imports \`${driver}\`` : dbModule ? `imports \`${dbModule}\`` : 'holds SQL'}): data access belongs to a repository` });
        else if ((driver || sql) && !DATA_LAYER.test(name)) problems.push({ where: name, file: name, problem: `data access outside the data layer (${driver ? `imports \`${driver}\`` : 'holds SQL'}): move it to a repository` });
      }
    }
    out.push(result(def('slices-and-layers'), problems, { missing: noBackend, detail: problems.length ? null : `${backendFiles.length} files: a folder per capability, data access in the data layer` }));
  }

  // Logging.
  {
    const problems = [];
    if (backend) {
      const loggers = backendFiles.filter((f) => /log(ger|ging)?\.[cm]?[jt]s$/i.test(path.basename(f)));
      if (!loggers.length) problems.push({ where: rel(backend), problem: 'no shared logger module (a `logger` or `logging` file)' });
      else {
        const all = loggers.map(read).join('\n');
        for (const key of ['correlationId', 'principalId']) if (!all.includes(key)) problems.push({ where: loggers.map(rel).join(', '), file: rel(loggers[0]), problem: `the logger never writes \`${key}\`` });
      }
      for (const f of backendFiles) {
        if (loggers.includes(f)) continue;
        const n = (read(f).match(/\bconsole\.(log|info|debug|warn|error)\s*\(/g) || []).length;
        if (n) problems.push({ where: rel(f), file: rel(f), problem: `${n} console call${n === 1 ? '' : 's'}: log through the shared logger` });
      }
    }
    out.push(result(def('logging'), problems, { missing: noBackend, detail: problems.length ? null : 'one shared logger, with correlationId and principalId' }));
  }

  // Live slices: the API suite's captured server log.
  {
    const evidence = path.resolve(project, typeof manifest.evidence === 'string' ? manifest.evidence : 'evidence');
    const candidates = [path.join(evidence, 'tests', 'api', 'run.log'), path.join(evidence, 'tests', 'logs', 'api-server.log'), path.join(evidence, 'tests', 'logs', 'api-run.log')];
    const log = candidates.find((f) => fs.existsSync(f));
    let r;
    if (!backend) r = result(def('live-slices'), [], { missing: noBackend });
    else if (!log) r = result(def('live-slices'), [], { missing: 'the API suite left no server log: set LOG_PATH to evidence/tests/api/run.log while it runs' });
    else {
      const text = read(log);
      const ids = new Set([...text.matchAll(/"correlationId"\s*:\s*"([^"]+)"/g)].map((m) => m[1]));
      let passing = 0; try { passing = scenariosWithResults(project, manifest).scenarios.filter((s) => s.status === 'passed' && !s.tags.includes('@e2e')).length; } catch { /* none */ }
      const problems = ids.size ? (passing && ids.size < passing ? [{ where: rel(log), file: rel(log), problem: `${ids.size} requests logged for ${passing} passing API scenarios: some scenarios never reached the server` }] : []) : [{ where: rel(log), file: rel(log), problem: 'no request line with a correlationId' }];
      r = result(def('live-slices'), problems, { short: true, detail: problems.length ? null : `${ids.size} requests logged, each with its correlation id` });
    }
    out.push(r);
  }

  // Stack conformance.
  {
    const problems = [];
    const overview = read(path.join(specs, 'architecture', 'overview.md'));
    const stack = overview.match(/^stack:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '');
    const yaml = stack ? [path.resolve(project, manifest.method || 'method'), path.join(knowledgeRoot, 'method')].map((m) => read(path.join(m, 'stacks', `${stack}.yaml`))).find(Boolean) : '';
    let checked = 0;
    if (yaml && backend) for (const key of ['backend', 'database', 'frontend', 'ui', 'build']) {
      const value = yaml.match(new RegExp(`^${key}:\\s*([\\w.-]+)`, 'm'))?.[1]?.toLowerCase();
      const wanted = value && STACK_PACKAGES[value];
      if (!wanted) continue;
      if (key === 'frontend' || key === 'ui') { if (!frontend) continue; }
      checked++;
      if (!wanted.some((p) => deps.has(p))) problems.push({ where: `${key}: ${value}`, problem: `the stack \`${stack}\` declares ${key} \`${value}\`, but no package.json depends on ${wanted.map((p) => `\`${p}\``).join(' or ')}` });
    }
    out.push(result(def('stack-conformance'), problems, { missing: !backend ? noBackend : !yaml ? 'no stack declared (specs/architecture/overview.md `stack`)' : null, detail: problems.length ? null : `${checked} stack choices found among the dependencies` }));
  }

  // No placeholders.
  {
    const problems = [];
    for (const f of [...backendFiles, ...frontendFiles]) read(f).split('\n').forEach((line, i) => {
      if (/\b(TODO|FIXME|XXX)\b|not implemented/i.test(line)) problems.push({ where: `${rel(f)}:${i + 1}`, file: rel(f), problem: line.trim().slice(0, 120) });
    });
    out.push(result(def('no-placeholders'), problems, { missing: noBackend, detail: problems.length ? `${problems.length} placeholders left` : 'none left' }));
  }

  // Operation markers (traceability).
  {
    const problems = [];
    const markers = new Map();
    for (const f of backendFiles) for (const m of read(f).matchAll(/MDE:\s*([A-Za-z][\w-]*)\.([A-Za-z][\w-]*)/g)) {
      const key = `${slug(m[1])}.${slug(m[2])}`;
      markers.set(key, [...(markers.get(key) || []), f]);
    }
    let r;
    if (!backend) r = result(def('operation-markers'), [], { missing: noBackend });
    else if (!markers.size) r = result(def('operation-markers'), [], { skipped: 'traceability is off: no `// MDE: <entity>.<op>` marker in the source' });
    else {
      let ops = 0;
      for (const [name, e] of readEntities(specs)) for (const op of e.operations) {
        ops++;
        const files = markers.get(`${slug(name)}.${slug(op)}`) || [];
        const layers = { route: files.some((f) => ROUTE_FILE.test(path.basename(f))), service: files.some((f) => /service/i.test(path.basename(f))), repository: files.some((f) => /repositor/i.test(path.basename(f))) };
        const missing = Object.entries(layers).filter(([, ok]) => !ok).map(([l]) => l);
        if (missing.length) problems.push({ where: `${name}.${op}`, problem: `not marked at its ${missing.join(', ')}` });
      }
      r = result(def('operation-markers'), problems, { detail: problems.length ? `${ops - problems.length} of ${ops} operations marked at every layer` : `${ops} operations marked at every layer` });
    }
    out.push(r);
  }

  // Runtime scripts.
  {
    const problems = [];
    const scripts = (readJson(path.join(project, 'package.json')) || {}).scripts || {};
    for (const role of ROLES) {
      const cmd = scripts[role];
      if (!cmd) problems.push({ where: 'package.json', file: 'package.json', problem: `no \`${role}\` script` });
      else if (/^\s*(true|exit\s+0|echo\b[^&|;]*)\s*$/i.test(cmd)) problems.push({ where: 'package.json', file: 'package.json', problem: `\`${role}\` does nothing (\`${cmd}\`): an unsupported role is left out, never a successful no-op` });
    }
    for (const role of ['mde:build', 'mde:test', 'mde:start', 'mde:health']) if (/\b(reset|drop|wipe|purge)\b/i.test(scripts[role] || '')) problems.push({ where: 'package.json', file: 'package.json', problem: `\`${role}\` runs a destructive reset: keep it as a script of its own` });
    out.push(result(def('runtime-scripts'), problems, { detail: problems.length ? null : `${ROLES.length} roles declared` }));
  }

  // Start and health, from the logs mde:start and mde:health leave.
  const logsDir = path.join(path.resolve(project, typeof manifest.evidence === 'string' ? manifest.evidence : 'evidence'), 'tests', 'logs');
  const appName = (readJson(path.join(project, 'package.json')) || {}).name || path.basename(project);
  const namesApp = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '').includes(String(appName).toLowerCase().replace(/[^a-z0-9]/g, '')) || text.toLowerCase().includes(path.basename(project).toLowerCase());
  const hasDb = fs.existsSync(path.join(app, 'migrations')) || fs.existsSync(path.join(app, 'backend', 'migrations')) || deps.has('pg') || deps.has('mysql2') || deps.has('better-sqlite3');
  {
    const problems = [];
    const start = read(path.join(logsDir, 'start.log')), health = read(path.join(logsDir, 'health.log')) || start;
    let r;
    if (!start) r = result(def('start-and-health'), [], { missing: 'no start log: `mde:start` leaves evidence/tests/logs/start.log, ending with its exit' });
    else {
      if (lastExit(start) !== 0) problems.push({ where: 'start.log', file: rel(path.join(logsDir, 'start.log')), problem: lastExit(start) === null ? 'the start log records no exit' : `the last start ended with exit ${lastExit(start)}` });
      if (!/health/i.test(health)) problems.push({ where: 'health.log', problem: 'no health answer recorded' });
      else {
        if (!namesApp(health)) problems.push({ where: 'health.log', problem: `the health answer does not name the application (\`${appName}\`)` });
        if (hasDb && !/postgres|mysql|sqlite|database|\bdb\b/i.test(health)) problems.push({ where: 'health.log', problem: 'the health answer names no database, which the application depends on' });
      }
      r = result(def('start-and-health'), problems, { detail: problems.length ? null : 'started; health names the application and its dependencies' });
    }
    out.push(r);
  }

  // Base path.
  {
    const problems = [];
    for (const f of [...backendFiles, ...frontendFiles]) {
      const text = read(f), name = rel(f);
      if (/API_BASE|apiBase|VITE_API_BASE/.test(text)) continue;
      if (/['"`]\/api(?:\/[^'"`]*)?['"`]/.test(text)) problems.push({ where: name, file: name, problem: 'a hard-coded `/api` path: take the API base from configuration (API_BASE)' });
    }
    for (const f of backendFiles) if (/origin\s*:\s*['"`](\*|https?:\/\/[^'"`]+)['"`]/.test(read(f))) problems.push({ where: rel(f), file: rel(f), problem: 'a fixed CORS origin: same-origin through the base path, or from configuration' });
    out.push(result(def('base-path'), problems, { missing: backend || frontend ? null : 'no source yet', detail: problems.length ? null : 'the API base from configuration' }));
  }

  // Configuration.
  {
    const problems = [];
    const keys = (file) => new Set(read(file).split('\n').map((l) => l.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1]).filter(Boolean));
    const envFile = path.join(project, '.env'), example = path.join(project, '.env.example');
    if (!fs.existsSync(example)) problems.push({ where: '.env.example', problem: 'no `.env.example` listing the configuration' });
    else for (const k of keys(envFile)) if (!keys(example).has(k)) problems.push({ where: '.env', problem: `\`${k}\` is not listed in .env.example` });
    const tracked = spawnSync('git', ['-C', project, 'ls-files', '--error-unmatch', '.env'], { encoding: 'utf8' });
    if (tracked.status === 0) problems.push({ where: '.env', problem: "`.env` is tracked by git: it is this machine's, and may hold secrets" });
    const ports = [...read(envFile || example).matchAll(/^\s*([A-Z_]*PORT)\s*=\s*(\d{2,5})\s*$/gm), ...read(example).matchAll(/^\s*([A-Z_]*PORT)\s*=\s*(\d{2,5})\s*$/gm)].map((m) => [m[1], m[2]]);
    const scriptsDir = path.join(app, 'scripts');
    const configFiles = sourceFiles(app, /\.config\.[cm]?[jt]s$|vite\.config|playwright\.config/).filter((f) => !f.includes('node_modules'));
    const scan = [...new Set([...backendFiles, ...frontendFiles, ...sourceFiles(scriptsDir), ...configFiles])];
    const seen = new Set();
    for (const [key, port] of ports) for (const f of scan) {
      const re = new RegExp(`(?:[:=]\\s*|port\\W{0,4}|localhost:|127\\.0\\.0\\.1:)${port}(?![\\d])`, 'i');
      if (re.test(read(f)) && !seen.has(`${f}:${port}`)) { seen.add(`${f}:${port}`); problems.push({ where: rel(f), file: rel(f), problem: `port ${port} (${key}) written in source: take it from .env` }); }
    }
    for (const f of [...backendFiles, ...frontendFiles, ...sourceFiles(scriptsDir)]) {
      const m = read(f).match(/\b(password|passwd|secret|api[_-]?key|token)\b\s*[:=]\s*['"]([^'"\s]{8,})['"]/i);
      if (m) problems.push({ where: rel(f), file: rel(f), problem: `a \`${m[1]}\` written in source: secrets come from configuration` });
    }
    out.push(result(def('configuration'), problems, { detail: problems.length ? null : 'from .env, listed in .env.example, nothing written in source' }));
  }

  // Readiness logs.
  {
    const problems = [];
    const wanted = [['env-check.log', 'configuration resolved'], ...(hasDb ? [['db-connect.log', 'the database is reachable'], ['migrate.log', 'migrations apply']] : []), ['health.log', 'the application started and identifies itself'], ['smoke.log', 'the smoke test passed'], ['teardown.log', 'what was started was stopped']];
    for (const [name, proves] of wanted) {
      const file = path.join(logsDir, name), text = read(file);
      if (!text) { problems.push({ where: name, problem: `missing \`${name}\`: nothing proves ${proves}` }); continue; }
      const exit = lastExit(text);
      if (exit !== null && exit !== 0) problems.push({ where: name, file: rel(file), problem: `ended with exit ${exit}` });
      else if (/\b(error|failed|refused)\b/i.test(text) && exit === null) problems.push({ where: name, file: rel(file), problem: 'shows an error' });
      if (name === 'db-connect.log' && !/select\s+1|round.?trip/i.test(text)) problems.push({ where: name, file: rel(file), problem: 'shows no round trip (`SELECT 1` or equivalent)' });
      if (name === 'health.log' && !namesApp(text)) problems.push({ where: name, file: rel(file), problem: `does not name the application (\`${appName}\`)` });
    }
    out.push(result(def('readiness-logs'), problems, { detail: problems.length ? `${wanted.length - new Set(problems.map((p) => p.where)).size} of ${wanted.length} readiness logs show success` : `${wanted.length} of ${wanted.length} readiness logs show success` }));
  }

  // Imports declared.
  {
    const problems = [];
    const builtins = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)]);
    const files = sourceFiles(app).filter((f) => !/[\\/](dist|build|coverage)[\\/]/.test(f));
    const missing = new Map();
    for (const f of files) for (const m of read(f).matchAll(/(?:^|[\s;])(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm)) {
      const spec = m[1] || m[2] || m[3] || m[4];
      if (!spec || spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('node:') || spec.startsWith('virtual:') || /^[@~]\//.test(spec) || spec.startsWith('#')) continue;
      const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
      if (builtins.has(pkg) || deps.has(pkg)) continue;
      missing.set(pkg, [...(missing.get(pkg) || []), rel(f)]);
    }
    for (const [pkg, where] of missing) problems.push({ where: where[0] + (where.length > 1 ? ` and ${where.length - 1} more` : ''), file: where[0], problem: `imports \`${pkg}\`, which no package.json declares` });
    out.push(result(def('imports-declared'), problems, { missing: files.length ? null : 'no source yet', detail: problems.length ? null : `${files.length} files, every import declared` }));
  }
  return out;
}

/** Runs the source checks and writes one report per Target: checks/server-code.md, checks/run-app.md, checks/dev-setup.md. */
export function checkSource({ project, manifest, reportDir, rows }) {
  const results = analyzeSource({ project, manifest, ...(rows ? { rows } : {}) });
  const reports = {};
  for (const [target, file, title, intro] of [
    ['server', 'server-code.md', 'Server — what a script can prove about the code', 'Slices and layers, logging, live requests, the stack, placeholders, and operation markers. Whether the code is right (thin routes, logic in services, correct validation) is the audit\'s.'],
    ['run-app', 'run-app.md', 'Run the application — what a script can prove', 'Its runtime scripts, its last start and health, and where its API base comes from.'],
    ['dev-setup', 'dev-setup.md', 'Development setup — what a script can prove', 'Its configuration, its readiness logs, and its declared dependencies.'],
  ]) reports[target] = writeCheckReport(path.join(reportDir, file), title, intro, results.filter((r) => r.target === target), project);
  return { results, reports };
}
