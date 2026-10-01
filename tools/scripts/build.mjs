// Builds dist/ from src/ (a mixed .js/.ts/.mjs tree): strips TS types (node:module's
// stripTypeScriptTypes, no type-checking), rewrites ".ts" import specifiers to ".js", copies
// everything else through as-is, then copies mde/method + mde/docs in and chmod's bin/mde.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(packageRoot, 'dist');
if (path.dirname(output) !== packageRoot || path.basename(output) !== 'dist') throw new Error('Invalid build output path');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

function copyTree(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    // playwright.config.js/features.md are dev-only (the config references test/, which is
    // itself excluded here, so shipping it would just be dead weight pointing at a folder that
    // doesn't exist in an installed copy; features.md is a project note, not runtime content).
    if (['node_modules', 'test', 'test-results', 'playwright-report', 'playwright.config.js', 'features.md'].includes(entry.name)) continue;
    const input = path.join(source, entry.name);
    const target = path.join(destination, entry.name.replace(/\.ts$/, '.js'));
    if (entry.isDirectory()) { copyTree(input, target); continue; }
    if (!/\.(ts|js|mjs)$/.test(entry.name)) { fs.copyFileSync(input, target); continue; }
    let code = fs.readFileSync(input, 'utf8');
    if (entry.name.endsWith('.ts')) code = stripTypeScriptTypes(code, { mode: 'transform', sourceUrl: input });
    // runtime now lives inside src/ (mde/tools/src/runtime/) as an ordinary sibling of
    // cli/ and workbench/, reached only through its own top-level boundary files
    // (runtime/api.ts, runtime/meta-model.ts, runtime/repository.ts — see those files' own
    // header comments) — plain relative imports the .ts-stripping pass below already handles
    // like any other file. No more @mdex/runtime package specifier to resolve/rewrite here.
    code = code.replace(/(["'])(\.{1,2}\/[^"']*)\.ts\1/g, '$1$2.js$1');
    fs.writeFileSync(target, code);
  }
}

copyTree(path.join(packageRoot, 'src'), output);
// Preserve knowledge files verbatim, including examples and tools — copied to packageRoot itself
// (mde/tools/method, mde/tools/docs), siblings of bin/ and dist/, not nested inside dist/, so an
// installed package shows install-folder/docs, install-folder/method directly (see paths.mjs's
// own knowledgeRoot comment for how the CLI finds them either way).
// Replace the snapshot rather than copying over it: files moved or deleted in the source must not
// linger in the package (they would ship, and `mde init` would copy them into new applications).
for (const name of ['method', 'docs']) {
  const target = path.join(packageRoot, name);
  if (path.dirname(target) !== packageRoot) throw new Error(`Invalid snapshot path ${target}`);
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(path.resolve(packageRoot, '..', name), target, { recursive: true });
}
fs.chmodSync(path.join(packageRoot, 'bin', 'mde.mjs'), 0o755);
console.log('Built CLI, Workbench, runtime support, static assets, method and docs.');
