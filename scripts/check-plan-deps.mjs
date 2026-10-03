// check-plan-deps.mjs — the goal loop's PRE-START dependency gate.
//
// The loop used to spend a whole pass discovering, mid-build, that a plan could never
// succeed: demo1X blocked at Gate 1 on pass 3 because the accepted stack (Python/FastAPI)
// could not satisfy target-mandated artifacts, after START and EVALUATE had already run.
// A precondition that is knowable BEFORE the plan starts should be reported before the
// plan starts — cheaply, and as one actionable list rather than a mid-flight blocker.
//
// Three dependency families, all checked against the plan ABOUT TO RUN:
//
//   1. TARGET preconditions — each named target's `requires:` (target→target edges) and
//      `inputs:` (tech-stack, a reachable database, a proven dev-setup) from
//      targets/catalogue.json. The method already declares these; nothing here is invented.
//   2. RUNTIME/TOOL — the toolchain the RECORDED STACK implies (python/node/dotnet, the
//      database client). Derived from tech-stack.md, not hardcoded, so a stack change
//      changes the probes.
//   3. PACKAGE — the app's declared dependencies are actually installed and coherent
//      (package.json vs node_modules, requirements.txt vs venv, *.csproj vs obj/).
//
// Usage:
//   node .mde/goal-loop/check-plan-deps.mjs <project-root> [--targets a,b] [--json]
//
// Exit 0 = all satisfied (or nothing to check); exit 1 = at least one blocking gap.
// Advisory-only gaps (a probe we cannot run) never fail the gate — they are reported
// as `warn`, because a false block is worse than a missed warning at this stage.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';

const args = process.argv.slice(2);
const rootArg = args.find((a) => !a.startsWith('--'));
if (!rootArg) {
  console.error('usage: node check-plan-deps.mjs <project-root> [--targets a,b] [--json]');
  process.exit(2);
}
const root = path.resolve(rootArg);
const asJson = args.includes('--json');
const targetsArg = (args.find((a) => a.startsWith('--targets=')) || '').split('=')[1]
  || (args.includes('--targets') ? args[args.indexOf('--targets') + 1] : '');

const readText = (rel) => { try { return fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const exists = (rel) => fs.existsSync(path.join(root, rel));

const findings = [];
const add = (level, area, item, detail, fix) => findings.push({ level, area, item, detail, fix });

// ---- inputs -----------------------------------------------------------------------
const techStack = readText('specs/design/tech-stack.md');
const stackTemplate = (techStack.match(/^stackTemplate:\s*(.+)$/im) || [])[1] || '';
const axis = (name) => {
  const m = techStack.match(new RegExp(`^\\|\\s*${name}\\s*\\|([^|]*)\\|`, 'im'));
  return m ? m[1].trim() : '';
};
const backend = `${axis('backend')} ${stackTemplate}`;
const frontend = `${axis('frontend')} ${stackTemplate}`;

let catalogue = [];
try { catalogue = JSON.parse(readText('.mde/method/targets/catalogue.json') || '[]'); } catch { catalogue = []; }
const byId = new Map(catalogue.map((t) => [t.id, t]));

// Targets to check: explicit --targets, else the active plan's declared targets.
function activePlanTargets() {
  const active = (readText('plans/active-plan.md').match(/^([\w./-]+)\s*$/m) || [])[1]
    || readText('plans/active-plan.md').trim().split('\n').filter(Boolean).pop() || '';
  const slug = active.replace(/^plans\//, '').trim();
  if (!slug) return { slug: '', targets: [] };
  // The plan records its targets as `## Loaded Targets` + `TARGET-<ID>` entries (the same
  // ids the verifier reads). Parse THAT, never prose: scanning prose for target-ish words
  // picks up narrative mentions ("documentation depends on…") and yields targets the plan
  // never loaded, which would then be graded against dependencies it does not have.
  for (const f of ['impact.md', 'status.md', 'scope.md']) {
    const text = readText(path.join('plans', slug, f));
    if (!text) continue;
    const sect = text.match(/^##\s+Loaded Targets\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/m);
    if (sect) {
      const ids = [...sect[1].matchAll(/^\s*-\s*TARGET-([\w-]+)\s*$/gim)].map((m) => m[1].toLowerCase());
      if (ids.length) return { slug, targets: [...new Set(ids)] };
    }
    // frontmatter form: `targets:` followed by a bullet list of bare ids
    const fm = text.match(/^targets:\s*\n((?:\s*-\s*[\w-]+\n?)+)/im);
    if (fm) return { slug, targets: fm[1].split('\n').map((l) => (l.match(/-\s*([\w-]+)/) || [])[1]).filter(Boolean) };
  }
  return { slug, targets: [] };
}
const plan = targetsArg
  ? { slug: '(explicit)', targets: targetsArg.split(',').map((s) => s.trim()).filter(Boolean) }
  : activePlanTargets();

// ---- 1. TARGET preconditions -------------------------------------------------------
// `requires:` edges are satisfied when the required target is ALSO in this plan or was
// produced by an earlier one (its artifacts exist). We cannot prove "an earlier plan ran"
// cheaply, so treat a required target absent from this plan as a warning, not a block —
// the verifier's own Gate 1 is the authority. `inputs:` are the real pre-start gate.
for (const id of plan.targets) {
  const t = byId.get(id);
  if (!t) { add('warn', 'target', id, 'not in targets/catalogue.json', 'recompile targets, or fix the plan\'s target name'); continue; }
  for (const req of t.requires || []) {
    if (!plan.targets.includes(req)) {
      add('warn', 'target', `${id} → ${req}`, `target '${id}' requires '${req}', which this plan does not load`,
        `add '${req}' to the plan's targets, or confirm an earlier plan already delivered it`);
    }
  }
  for (const inp of t.inputs || []) {
    if (/^tech-stack/i.test(inp)) {
      if (!techStack.trim()) {
        add('block', 'target', `${id} ← tech-stack`, 'specs/design/tech-stack.md is missing or empty',
          'run the application-design plan first (it records the stack)');
      }
    } else if (/^user:/i.test(inp)) {
      add('warn', 'target', `${id} ← ${inp.replace(/^user:\s*/i, '')}`, 'requires a user decision', 'confirm this input is settled before the plan runs');
    }
    // `derived:` inputs are covered by the runtime/package probes below.
  }
}

// ---- 2. RUNTIME / TOOL --------------------------------------------------------------
function probeTool(cmd) {
  const bin = cmd.split(/\s+/)[0];
  try {
    if (process.platform === 'win32') execSync(cmd, { stdio: 'ignore', timeout: 8000 });
    else execFileSync(bin, cmd.split(/\s+/).slice(1), { stdio: 'ignore', timeout: 8000 });
    return true;
  } catch { return false; }
}
// Which runtimes the RECORDED stack implies. Derived, never hardcoded to one stack.
const runtimeProbes = [];
if (/python|fastapi|django|flask/i.test(backend)) runtimeProbes.push(['python', 'python --version', 'python3 --version']);
if (/node|express|nest/i.test(backend) || /react|vue|svelte|angular|vite/i.test(frontend)) runtimeProbes.push(['node', 'node --version']);
if (/dotnet|\.net|csharp|aspnet/i.test(backend)) runtimeProbes.push(['dotnet', 'dotnet --version']);
if (/\bjava\b|spring/i.test(backend)) runtimeProbes.push(['java', 'java -version']);
if (/\bgo(lang)?\b/i.test(backend)) runtimeProbes.push(['go', 'go version']);

for (const [name, ...cmds] of runtimeProbes) {
  if (!cmds.some((c) => probeTool(c))) {
    add('block', 'runtime', name, `the stack selects ${name} but it is not on PATH`, `install ${name}, or change the stack axis in tech-stack.md`);
  }
}

// The database the stack selects must have a connection string; reachability is the
// dev-setup/run-app target's job, so a blank string blocks and an unreachable one warns.
if (/postgres/i.test(`${backend} ${stackTemplate}`) || /postgres/i.test(techStack)) {
  const env = readText('.env');
  const url = (env.match(/^DATABASE_URL\s*=\s*(.+)$/m) || [])[1];
  const needsDb = plan.targets.some((t) => ['persistence', 'run-app', 'dev-setup'].includes(t));
  if (needsDb && (!url || !url.trim())) {
    add('block', 'runtime', 'DATABASE_URL', 'the stack selects PostgreSQL but DATABASE_URL is unset in .env',
      'set DATABASE_URL in .env (see .env.example)');
  }
}

// ---- 3. PACKAGE ---------------------------------------------------------------------
// Declared-vs-installed, per ecosystem. Only checked when the manifest exists — a plan
// that has not generated the app yet legitimately has none.
if (exists('package.json')) {
  const pkg = JSON.parse(readText('package.json') || '{}');
  const declared = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) });
  if (declared.length && !exists('node_modules')) {
    add('block', 'package', 'node_modules', `${declared.length} package(s) declared in package.json but node_modules is absent`, 'run the app\'s install operation (npm install)');
  } else if (declared.length) {
    const missing = declared.filter((d) => !exists(path.join('node_modules', d)));
    if (missing.length) {
      add('block', 'package', 'node_modules', `${missing.length} declared package(s) not installed: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}`, 'run the app\'s install operation (npm install)');
    }
  }
}
if (exists('requirements.txt') || exists('pyproject.toml')) {
  const hasVenv = ['.venv', 'venv', '.tox'].some((d) => exists(d));
  if (!hasVenv) {
    add('warn', 'package', 'python env', 'requirements.txt/pyproject.toml present but no .venv/venv found', 'create the virtualenv and install (python -m venv .venv && pip install -r requirements.txt)');
  }
}
const csproj = (() => { try { return fs.readdirSync(root).some((f) => f.endsWith('.csproj') || f.endsWith('.sln')); } catch { return false; } })();
if (csproj && !exists('obj')) {
  add('warn', 'package', 'dotnet restore', 'a .csproj/.sln is present but obj/ is absent (packages not restored)', 'run dotnet restore');
}

// ---- report --------------------------------------------------------------------------
const blocks = findings.filter((f) => f.level === 'block');
const warns = findings.filter((f) => f.level === 'warn');

if (asJson) {
  console.log(JSON.stringify({ plan: plan.slug, targets: plan.targets, ok: blocks.length === 0, blocks, warns }, null, 2));
} else {
  console.log(`plan dependency precheck — plan: ${plan.slug || '(none)'}  targets: ${plan.targets.join(', ') || '(none declared)'}`);
  if (!findings.length) {
    console.log('  all declared dependencies satisfied.');
  } else {
    for (const f of [...blocks, ...warns]) {
      console.log(`  [${f.level === 'block' ? 'BLOCK' : ' warn'}] ${f.area}/${f.item}: ${f.detail}`);
      console.log(`           fix: ${f.fix}`);
    }
  }
  console.log(`  ${blocks.length} blocking, ${warns.length} advisory`);
}

process.exit(blocks.length ? 1 : 0);
