// `mde render-diagrams`: render every Graphviz DOT diagram in an application to SVG, next to its
// source (docs/diagrams/erd.dot -> erd.svg). Native Graphviz `dot` is used when it is on PATH;
// otherwise the bundled WASM Graphviz (@hpcc-js/wasm-graphviz), so no system install is needed.
// With `check`, nothing is written: it reports which SVGs are missing or out of date.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'method']);

/** Every *.dot under `root` (skipping dependencies, build output and the Method copy), as absolute paths. */
export function findDotFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(full); }
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.dot')) out.push(full);
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out.sort();
}

let wasmGraphviz = null;
async function renderer() {
  const probe = spawnSync('dot', ['-V'], { encoding: 'utf8', timeout: 10_000 });
  if (!probe.error && probe.status === 0) {
    return {
      backend: 'graphviz',
      render(source) {
        const result = spawnSync('dot', ['-Tsvg'], { input: source, encoding: 'utf8', timeout: 60_000 });
        if (result.status !== 0) throw new Error((result.stderr || result.stdout || 'dot failed').trim());
        return result.stdout;
      },
    };
  }
  if (!wasmGraphviz) {
    const { Graphviz } = await import('@hpcc-js/wasm-graphviz');
    wasmGraphviz = await Graphviz.load();
  }
  return { backend: 'wasm', render: (source) => wasmGraphviz.layout(source, 'svg', 'dot') };
}

const normalize = (text) => text.replace(/\r\n/g, '\n').trim();

/**
 * @param {object} opts
 * @param {string} opts.project - the application folder
 * @param {boolean} [opts.check] - report missing or stale SVGs instead of writing them
 * @returns {Promise<{ok: boolean, backend: string|null, diagrams: Array<{dot: string, svg: string, status: 'rendered'|'current'|'missing'|'stale'|'failed', error?: string}>}>}
 */
export async function renderDiagrams({ project, check = false }) {
  project = path.resolve(project);
  const dots = findDotFiles(project);
  if (!dots.length) return { ok: true, backend: null, diagrams: [] };
  const engine = await renderer();
  const rel = (p) => path.relative(project, p).split(path.sep).join('/');
  const diagrams = [];
  for (const dot of dots) {
    const svg = dot.replace(/\.dot$/i, '.svg');
    const entry = { dot: rel(dot), svg: rel(svg) };
    let rendered;
    try { rendered = engine.render(fs.readFileSync(dot, 'utf8')); }
    catch (e) { diagrams.push({ ...entry, status: 'failed', error: e.message }); continue; }
    if (check) {
      if (!fs.existsSync(svg)) entry.status = 'missing';
      else entry.status = normalize(fs.readFileSync(svg, 'utf8')) === normalize(rendered) ? 'current' : 'stale';
    } else {
      fs.writeFileSync(svg, rendered);
      entry.status = 'rendered';
    }
    diagrams.push(entry);
  }
  const ok = diagrams.every((d) => d.status === 'rendered' || d.status === 'current');
  return { ok, backend: engine.backend, diagrams };
}
