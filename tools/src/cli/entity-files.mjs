// Where an application's entity specs are, for the CLI's checks (mde verify): each ABE's folder
// under its capability (specs/requirements/capabilities/<capability>/<abe>/), and, in applications
// from before ABEs, specs/requirements/entities/. The same folder rule as the runtime's model
// loader (runtime/src/meta/requirements/capability.ts): inside a capability, every folder but use-cases/,
// business-rules/, events/, and workflows/ is an ABE.
import fs from 'node:fs';
import path from 'node:path';

const RESERVED = new Set(['use-cases', 'business-rules', 'events', 'workflows']);
const subfolders = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(dir, e.name)) : []);

/** The folders that hold entity specs, given the specs folder. */
export function entityFolders(specs) {
  const requirements = path.join(specs, 'requirements');
  const abes = subfolders(path.join(requirements, 'capabilities'))
    .flatMap((capability) => subfolders(capability).filter((dir) => !RESERVED.has(path.basename(dir).toLowerCase())));
  return [path.join(requirements, 'entities'), ...abes.sort()].filter((dir) => fs.existsSync(dir));
}

/** Every entity spec (a Markdown file declaring `type: entity`), given the specs folder, sorted by file name. */
export function entityFiles(specs) {
  return entityFolders(specs)
    .flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => path.join(dir, f)))
    .filter((file) => /^type:\s*entity\s*$/m.test((fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/) || [])[1] || ''))
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}
