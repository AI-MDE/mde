#!/usr/bin/env node
// The CLI and the Workbench. In a checkout of the mde repository they run from their source (Node
// strips the TypeScript; nothing is built to start, and the Method is mde/method itself). An
// installed package has no src/: it runs its build, dist/, made when the package is packed.
import fs from 'node:fs';
const source = new URL('../src/cli/index.mjs', import.meta.url);
const { main } = await import(fs.existsSync(source) ? source.href : new URL('../dist/cli/index.mjs', import.meta.url).href);
try { process.exitCode = await main(process.argv.slice(2)) ?? 0; }
catch (error) { console.error(error.message); process.exitCode = 1; }
