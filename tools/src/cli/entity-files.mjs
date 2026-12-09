// Where an application's entity specs are, for the CLI's checks (mde verify), Method 0.7.0 (Entity,
// Location): under each capability (specs/requirements/capabilities/<capability>/<entity>.md), and in
// the folders of entities with parts (<capability>/<entity>/, at any depth: a part with parts has its
// own folder inside); in applications from before, specs/requirements/entities/. Directly inside a
// capability, use-cases/, business-rules/, events/ and workflows/ hold no entities; inside an entity's
// folder, events/ holds its business events. An ABE folder (before 0.7.0) is an entity's folder.
import fs from 'node:fs';
import path from 'node:path';

const RESERVED = new Set(['use-cases', 'business-rules', 'events', 'workflows']);
const subfolders = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(dir, e.name)) : []);

/** An entity's folder and the folders of its parts inside it. */
function entityFolder(dir) {
  return [dir, ...subfolders(dir).filter((d) => path.basename(d).toLowerCase() !== 'events').flatMap(entityFolder)];
}

/** The folders that hold entity specs, given the specs folder: each capability's, and its entities' folders. */
export function entityFolders(specs) {
  const requirements = path.join(specs, 'requirements');
  const folders = subfolders(path.join(requirements, 'capabilities'))
    .flatMap((capability) => [capability, ...subfolders(capability).filter((dir) => !RESERVED.has(path.basename(dir).toLowerCase())).flatMap(entityFolder)]);
  return [path.join(requirements, 'entities'), ...folders.sort()].filter((dir) => fs.existsSync(dir));
}

/** Every entity spec (a Markdown file declaring `type: entity`), given the specs folder, sorted by file name. */
export function entityFiles(specs) {
  return entityFolders(specs)
    .flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => path.join(dir, f)))
    .filter((file) => /^type:\s*entity\s*$/m.test((fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/) || [])[1] || ''))
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}
