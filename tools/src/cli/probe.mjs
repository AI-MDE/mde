// The acceptance probe (method/architecture/formats.md, "The probe"): checks the running
// application against its requirements, from outside, with checks the builder never writes.
//
// What it expects comes from the requirements alone: `deriveAuthorization` (authorization.mjs)
// grants an operation to the roles that are actors of a use case invoking it. Against the running
// application, for every operation the requirements name:
//
//   - exposed:   the application's operations map names a route for it;
//   - allowed:   each granted role gets past the gate (anything but 401 or 403);
//   - refused:   each other role gets 403;
//   - anonymous: a call with no credential gets 401;
//   - one error body: every 4xx answer is JSON of one shape (the same top-level keys).
//
// The calls carry an empty body and a well-formed but unknown record id, so an application that
// decides authorization before it validates input or looks the record up (the contract's item 6)
// writes nothing. The probe never starts the application: `mde:start` does, or the user.
//
// What it needs from the application (the contract's item 3 and 6):
//   GET  {api}/__mde/operations  -> [{ entity, operation, method, path }], `{…}` in a path for a record id
//   POST {api}/__mde/session     { role } -> { token } (a bearer token) or a Set-Cookie; development only
// or, for an application that predates them, the same in `mde-probe.json` at the project root:
//   { "operations": [...], "session": { "method": "POST", "path": "/auth/login",
//     "body": { "email": "{user}", "password": "demo" }, "users": { "<role>": "<user>" }, "token": "token" } }
import fs from 'node:fs';
import path from 'node:path';
import { deriveAuthorization } from './authorization.mjs';

const UNKNOWN_ID = '00000000-0000-0000-0000-000000000000';
const NL = '\n';

/** The project-root `.env` as a map; missing file, empty map. */
export function readEnv(project) {
  const out = {};
  let text = '';
  try { text = fs.readFileSync(path.join(project, '.env'), 'utf8'); } catch { return out; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

/** Where the API answers: MDE_PROBE_URL, else http://localhost:{API_PORT}{BASE_PATH}{API_BASE}. */
export function apiRoot(project, env = readEnv(project)) {
  if (env.MDE_PROBE_URL) return env.MDE_PROBE_URL.replace(/\/+$/, '');
  const base = (env.BASE_PATH || '').replace(/\/+$/, '');
  const api = env.API_BASE ?? '/api';
  return `http://localhost:${env.API_PORT || 3000}${base}${api}`.replace(/\/+$/, '');
}

const norm = (s) => String(s || '').replace(/[^a-z0-9]/gi, '').toLowerCase();

/**
 * What the requirements expect: { roles: [id], rows: [{ entity, operation, allowed: [role] }] }.
 * Every operation the use cases grant, and each entity's read.
 */
export function probeExpectations(specs) {
  const { file } = deriveAuthorization(specs);
  const granted = new Set();
  const rows = [];
  for (const [entity, ops] of Object.entries(file)) {
    if (entity === '$comment' || entity === 'roles') continue;
    for (const [operation, roles] of Object.entries(ops)) {
      rows.push({ entity, operation, allowed: [...roles].sort() });
      for (const r of roles) granted.add(r);
    }
  }
  const roles = file.roles ? Object.keys(file.roles).sort() : [...granted].sort();
  return { roles, rows };
}

/** The probe's settings file, mde-probe.json at the project root, or {}. */
function readProbeFile(project) {
  try { return JSON.parse(fs.readFileSync(path.join(project, 'mde-probe.json'), 'utf8')); } catch { return {}; }
}

async function call(fetchImpl, method, url, { headers = {}, body, timeoutMs = 10_000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method, headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal, redirect: 'manual' });
    const text = await res.text().catch(() => '');
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    const setCookie = typeof res.headers?.getSetCookie === 'function' ? res.headers.getSetCookie() : (res.headers?.get?.('set-cookie') ? [res.headers.get('set-cookie')] : []);
    return { status: res.status, json, text, setCookie };
  } catch (e) {
    return { status: 0, error: e.name === 'AbortError' ? `no answer in ${Math.round(timeoutMs / 1000)}s` : e.message };
  } finally { clearTimeout(timer); }
}

const pick = (obj, dotted) => String(dotted || 'token').split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const cookieHeader = (setCookie) => setCookie.map((c) => c.split(';')[0]).filter(Boolean).join('; ');

/** The application's operations map: from {api}/__mde/operations, else mde-probe.json. */
async function operationsMap(fetchImpl, root, probeFile) {
  const r = await call(fetchImpl, 'GET', `${root}/__mde/operations`);
  if (r.status === 200 && Array.isArray(r.json)) return { from: '__mde/operations', list: r.json };
  if (Array.isArray(probeFile.operations)) return { from: 'mde-probe.json', list: probeFile.operations };
  return { from: null, list: null, why: r.status === 0 ? `the application does not answer at ${root} (${r.error}): start it (mde:start) first` : `${root}/__mde/operations answered ${r.status}, and there is no mde-probe.json` };
}

/** A credential per role: headers to send, or the reason there is none. */
async function sessionFor(fetchImpl, root, probeFile, role) {
  const s = probeFile.session;
  const r = s
    ? await call(fetchImpl, s.method || 'POST', `${root}${s.path}`, { body: JSON.parse(JSON.stringify(s.body || {}).replaceAll('{role}', role).replaceAll('{user}', s.users?.[role] ?? role)) })
    : await call(fetchImpl, 'POST', `${root}/__mde/session`, { body: { role } });
  if (r.status < 200 || r.status >= 300) return { headers: null, why: r.status === 0 ? r.error : `the session for \`${role}\` answered ${r.status}` };
  const token = r.json ? pick(r.json, s?.token) : null;
  if (typeof token === 'string' && token) return { headers: { Authorization: `Bearer ${token}` } };
  if (r.setCookie?.length) return { headers: { Cookie: cookieHeader(r.setCookie) } };
  return { headers: null, why: `the session for \`${role}\` returned no token and no cookie` };
}

const routeOf = (list, entity, operation) => list.find((o) => norm(o.entity) === norm(entity) && norm(o.operation) === norm(operation));
const fillPath = (p) => String(p).replace(/\{[^}]+\}|:[A-Za-z_]\w*/g, UNKNOWN_ID);

/**
 * Runs the probe. { status: passed | failed | unavailable, detail, from, roles, rows, counts, errorShapes }.
 * `fetchImpl` is injectable for tests.
 */
export async function runProbe({ project, manifest = {}, fetchImpl = globalThis.fetch, timeoutMs = 10_000 } = {}) {
  project = path.resolve(project);
  const specs = path.resolve(project, manifest.specs || 'specs');
  const root = apiRoot(project);
  const expected = probeExpectations(specs);
  if (!expected.rows.length) return { status: 'unavailable', detail: 'the requirements grant no operation to any role (no use case with actors and operations)', root, roles: [], rows: [] };
  const probeFile = readProbeFile(project);
  const map = await operationsMap(fetchImpl, root, probeFile);
  if (!map.list) return { status: 'unavailable', detail: map.why, root, roles: expected.roles, rows: [] };

  const sessions = {};
  for (const role of expected.roles) sessions[role] = await sessionFor(fetchImpl, root, probeFile, role);

  const shapes = new Map(); // shape key -> count
  const noteShape = (r) => {
    if (r.status < 400 || r.status >= 500) return;
    const key = r.json && typeof r.json === 'object' && !Array.isArray(r.json) ? Object.keys(r.json).sort().join(',') : '(not JSON)';
    shapes.set(key, (shapes.get(key) || 0) + 1);
  };

  const rows = [];
  for (const exp of expected.rows) {
    const route = routeOf(map.list, exp.entity, exp.operation);
    const row = { ...exp, route: route ? `${String(route.method || 'GET').toUpperCase()} ${route.path}` : null, results: {}, anonymous: null };
    if (!route) { row.exposed = false; rows.push(row); continue; }
    row.exposed = true;
    const method = String(route.method || 'GET').toUpperCase();
    const url = `${root}${fillPath(route.path).startsWith('/') ? '' : '/'}${fillPath(route.path)}`;
    const body = method === 'GET' || method === 'DELETE' ? undefined : {};
    const anon = await call(fetchImpl, method, url, { body, timeoutMs });
    noteShape(anon);
    row.anonymous = { status: anon.status, ok: anon.status === 401, error: anon.error };
    for (const role of expected.roles) {
      const allowed = exp.allowed.includes(role);
      const s = sessions[role];
      if (!s.headers) { row.results[role] = { allowed, status: null, ok: false, why: s.why }; continue; }
      const r = await call(fetchImpl, method, url, { headers: s.headers, body, timeoutMs });
      noteShape(r);
      // Allowed: past the gate (a 400, 404 or 422 is fine: the call itself was not valid; a 5xx is
      // not, as an invalid call must be refused with the error body, not crash). Refused: 403.
      const ok = allowed ? r.status >= 200 && r.status < 500 && ![401, 403].includes(r.status) : r.status === 403;
      row.results[role] = { allowed, status: r.status, ok, why: r.error };
    }
    rows.push(row);
  }

  const exposed = rows.filter((r) => r.exposed);
  const pairs = exposed.flatMap((r) => Object.values(r.results));
  const counts = {
    operations: rows.length,
    exposed: exposed.length,
    pairs: pairs.length,
    pairsOk: pairs.filter((p) => p.ok).length,
    refusedWrongly: pairs.filter((p) => p.allowed && !p.ok).length,
    allowedWrongly: pairs.filter((p) => !p.allowed && !p.ok).length,
    anonymous: exposed.length,
    anonymousOk: exposed.filter((r) => r.anonymous?.ok).length,
    rolesWithoutSession: expected.roles.filter((r) => !sessions[r].headers),
  };
  const errorShapes = [...shapes.entries()].map(([keys, n]) => ({ keys, n }));
  const oneShape = errorShapes.length <= 1 && !errorShapes.some((s) => s.keys === '(not JSON)');
  const passed = counts.exposed === counts.operations && counts.pairsOk === counts.pairs && counts.anonymousOk === counts.anonymous && oneShape && !counts.rolesWithoutSession.length;
  const parts = [
    `${counts.exposed} of ${counts.operations} operations exposed`,
    `${counts.pairsOk} of ${counts.pairs} role and operation pairs as the requirements grant`,
    counts.allowedWrongly ? `${counts.allowedWrongly} let through that should be refused` : '',
    counts.refusedWrongly ? `${counts.refusedWrongly} refused, or failing with a 5xx, that should be let through` : '',
    `${counts.anonymousOk} of ${counts.anonymous} refused to an anonymous caller`,
    oneShape ? 'one error body' : `${errorShapes.length} error body shapes`,
    counts.rolesWithoutSession.length ? `no session for ${counts.rolesWithoutSession.join(', ')}` : '',
  ].filter(Boolean);
  return { status: passed ? 'passed' : 'failed', detail: parts.join('; '), root, from: map.from, roles: expected.roles, rows, counts, errorShapes, sessions: Object.fromEntries(Object.entries(sessions).map(([r, s]) => [r, s.headers ? 'ok' : s.why])) };
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|');

/** The probe's report, evidence/probe/authorization.md. Returns the file written. */
export function writeProbeReport(result, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lines = [
    '# Acceptance probe: authorization and exposure',
    '',
    `**${result.status === 'passed' ? 'Passed' : result.status === 'failed' ? 'Failed' : 'Not run'}:** ${result.detail}.`,
    '',
    `Checked against the running application at \`${result.root}\`${result.from ? `, routes from \`${result.from}\`` : ''}. What is expected comes from the requirements (use cases and roles), never from the application: a role may run an operation when it is an actor of a use case that invokes it. Each call carries an empty body and an unknown record id, so an application that checks authorization first writes nothing.`,
    '',
  ];
  if (result.rows?.length) {
    lines.push('Legend: ✅ as required · ❌ not as required, with the status received · **allow** the requirements grant it · refuse they do not.', '');
    lines.push(`| Operation | Route | Anonymous | ${result.roles.map(cell).join(' | ')} |`);
    lines.push(`|---|---|---|${result.roles.map(() => '---').join('|')}|`);
    for (const r of result.rows) {
      const op = `\`${r.entity}.${r.operation}\``;
      if (!r.exposed) { lines.push(`| ${op} | ❌ not exposed | | ${result.roles.map(() => '').join(' | ')} |`); continue; }
      const anon = r.anonymous ? `${r.anonymous.ok ? '✅' : '❌'} ${r.anonymous.status || r.anonymous.error || ''}` : '';
      const cells = result.roles.map((role) => {
        const x = r.results[role];
        if (!x) return '';
        return `${x.ok ? '✅' : '❌'} ${x.allowed ? '**allow**' : 'refuse'} ${x.status ?? ''}${x.why ? ` (${cell(x.why)})` : ''}`;
      });
      lines.push(`| ${op} | \`${cell(r.route)}\` | ${anon} | ${cells.join(' | ')} |`);
    }
    lines.push('');
  }
  if (result.errorShapes?.length) {
    lines.push('## Error bodies', '', 'Every 4xx answer should be JSON of one shape. The shapes received, by their top-level keys:', '');
    for (const s of result.errorShapes) lines.push(`- \`${s.keys || '(empty object)'}\`: ${s.n} answers`);
    lines.push('');
  }
  if (result.sessions && Object.values(result.sessions).some((v) => v !== 'ok')) {
    lines.push('## Sessions', '');
    for (const [role, v] of Object.entries(result.sessions)) if (v !== 'ok') lines.push(`- \`${role}\`: ${v}`);
    lines.push('');
  }
  fs.writeFileSync(file, lines.join(NL), 'utf8');
  return file;
}
