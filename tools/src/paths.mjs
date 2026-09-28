import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const codeRoot = path.dirname(fileURLToPath(import.meta.url));
export const packageRoot = path.dirname(codeRoot);
export const workbenchRoot = path.join(codeRoot, 'workbench');
// Running from source (codeRoot = .../mde/tools/src), method/ and docs/ are the real siblings
// one level above packageRoot (.../mde/method, .../mde/docs). A built/installed package copies
// its own snapshot of them to packageRoot/method, packageRoot/docs (see scripts/build.mjs) —
// visible right alongside bin/ and dist/ in an installed node_modules/@mdex/mde, not buried
// inside dist/ — so from dist (codeRoot = .../mde/tools/dist) they're one level LESS deep,
// at packageRoot itself.
export const knowledgeRoot = path.basename(codeRoot) === 'dist' ? packageRoot : path.resolve(packageRoot, '..');
const checkout = path.resolve(packageRoot, '../..');
export const repositoryRoot = fs.existsSync(path.join(checkout, 'CONCEPTS.md')) ? checkout : packageRoot;
export function resolveMdeDirectory(location) {
  if (path.resolve(location) === packageRoot) return knowledgeRoot;
  if (fs.existsSync(path.join(location, 'method', 'bootstrap.md'))) return location;
  throw new Error(`Method directory not found at ${location}`);
}
