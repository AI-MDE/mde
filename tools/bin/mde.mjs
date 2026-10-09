#!/usr/bin/env node
import { main } from '../dist/cli/index.mjs';
try { process.exitCode = await main(process.argv.slice(2)) ?? 0; }
catch (error) { console.error(error.message); process.exitCode = 1; }
