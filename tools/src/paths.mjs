import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const codeRoot = path.dirname(fileURLToPath(import.meta.url));
export const packageRoot = path.dirname(codeRoot);
export const workbenchRoot = path.join(codeRoot, 'workbench');
// Running from source (codeRoot = .../mde/tools/src), method/ and docs/ are the real siblings
// one level above packageRoot (.../mde/method, .../mde/docs). A built/installed package copies
// its own snapshot of them to packageRoot/method, packageRoot/docs (see scripts/build.mjs) —
// visible right alongside bin/ and dist/ in an installed global @omnibuilder/mde package, not buried
// inside dist/ — so from dist (codeRoot = .../mde/tools/dist) they're one level LESS deep,
// at packageRoot itself.
export const knowledgeRoot = path.basename(codeRoot) === 'dist' ? packageRoot : path.resolve(packageRoot, '..');
// Running from a build inside a source checkout (an `npm link`ed mde/tools), the Method its copy
// was made from (mde/method); null for a package installed from the registry, or running from source.
// The copy is only as new as the last `npm run build`, so update-app checks the two agree.
const sourceMethod = path.resolve(packageRoot, '..', 'method');
export const sourceMethodDir = path.basename(codeRoot) === 'dist' && fs.existsSync(path.join(sourceMethod, 'bootstrap.md')) ? sourceMethod : null;
const checkout = path.resolve(packageRoot, '../..');
// Always the computed checkout dir, unconditionally — same style as knowledgeRoot just above,
// which never gated on a sentinel file either. This used to require C:\...\CONCEPTS.md to exist
// before trusting `checkout` as the real workspace root (falling back to the much narrower
// packageRoot otherwise) — but CONCEPTS.md never existed anywhere in this repo's tracked history,
// so that check was permanently false, silently narrowing repositoryRoot for every project this
// tool ever served: a project's own mde.json pointing a cross-project reference (e.g.
// method: "../../mde/method") outside its own folder but still inside the real workspace would
// fail safe-path.ts's containment check with "path must stay within the repository or the
// application folder" — a real, reachable bug, not a hypothetical one (see FileService.ts's own
// resolveWithin/isWithin callers, all of which take repositoryRoot as one of their allowed roots).
export const repositoryRoot = checkout;
export function resolveMdeDirectory(location) {
  if (path.resolve(location) === packageRoot) return knowledgeRoot;
  if (fs.existsSync(path.join(location, 'method', 'bootstrap.md'))) return location;
  throw new Error(`Method directory not found at ${location}`);
}
