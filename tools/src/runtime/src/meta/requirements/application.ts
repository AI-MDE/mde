// An application's entities and use cases, wherever the Method puts them, loaded into one model.
// Entities live in their ABE folders (specs/requirements/capabilities/<capability>/<abe>/) and, in
// applications from before ABEs, in specs/requirements/entities/; use cases in
// specs/requirements/use-cases/ and under their capability (capabilities/<capability>/use-cases/).
// Folders that do not exist are skipped: an application with no entities yet loads an empty model.
import fs from "node:fs";
import path from "node:path";
import type { EntityDefinition, UseCaseDefinition } from "../../../model-types.ts";
import { loadEntities, entityNamesIn } from "./entity.ts";
import { deriveRelationships } from "../relationships.ts";
import { loadUseCases } from "./use-case.ts";
import { abeFolders } from "./capability.ts";

const existing = (dirs: string[]) => [...new Set(dirs)].filter((dir) => fs.existsSync(dir));

/** The folders holding the application's entities and use cases, from its requirements folder. */
export function specFolders(requirementsDir: string): { entities: string[]; useCases: string[] } {
  const capabilities = path.join(requirementsDir, "capabilities");
  const capabilityUseCases = fs.existsSync(capabilities)
    ? fs.readdirSync(capabilities, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => path.join(capabilities, e.name, "use-cases"))
    : [];
  return {
    entities: existing([path.join(requirementsDir, "entities"), ...abeFolders(requirementsDir).map((a) => a.dir)]),
    useCases: existing([path.join(requirementsDir, "use-cases"), ...capabilityUseCases]),
  };
}

// Each merged Map still carries sourceFiles (and, for entities, entityClasses), so code that writes
// back to an artifact's own file keeps working. A name declared in two folders is an authoring
// conflict, not something to guess at: it throws rather than letting the later folder win.

/** The entities of every folder, as one model: names resolve across folders (a relationship may cross between ABEs), and the relationships one entity implies on another are derived once all are loaded. */
export async function loadEntitiesFrom(directories: string[]) {
  const names = entityNamesIn(directories);
  const merged = Object.assign(new Map<string, EntityDefinition>(), { sourceFiles: new Map<string, string>(), entityClasses: new Map<string, unknown>() });
  for (const directory of directories) {
    const loaded = await loadEntities(directory, names);
    for (const [name, entity] of loaded) {
      if (merged.has(name)) throw new Error(`Entity "${name}" is declared in more than one folder (also found under ${directory})`);
      merged.set(name, entity);
      merged.sourceFiles.set(name, loaded.sourceFiles.get(name));
      if (loaded.entityClasses.has(name)) merged.entityClasses.set(name, loaded.entityClasses.get(name));
    }
  }
  deriveRelationships(merged);
  return merged;
}

/** The use cases of every folder, as one model. */
export function loadUseCasesFrom(directories: string[]) {
  const merged = Object.assign(new Map<string, UseCaseDefinition>(), { sourceFiles: new Map<string, string>() });
  for (const directory of directories) {
    const loaded = loadUseCases(directory);
    for (const [name, useCase] of loaded) {
      if (merged.has(name)) throw new Error(`Use case "${name}" is declared in more than one folder (also found under ${directory})`);
      merged.set(name, useCase);
      merged.sourceFiles.set(name, loaded.sourceFiles.get(name));
    }
  }
  return merged;
}
