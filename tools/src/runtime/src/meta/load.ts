// The meta component's entry point: the application's model, wherever and however it is kept.
// An application with a design is loaded from its design alone (model.ts), with its Entity Classes,
// and an invalid design does not load. An application without a design yet (one from before the
// complete design) is read from its requirements by the older readers (requirements/), until it is
// designed.
//
// Entity Classes (method/metamodel/design/entity-class.md) are the application's own functions for what
// no condition can say: `app/classes/<Entity>.ts` (or `.js`), each exporting the functions its
// entity's `code` rules name as their `method`. A rule naming a function that is not there is a
// problem in the model, like any other.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ApplicationModel } from "./model.ts";
import { hasModel, loadModel, modelFolder, rolesFrom, ModelError } from "./model.ts";
import { applyAuthorizationFile } from "./authorization-file.ts";
import { specFolders, loadEntitiesFrom, loadUseCasesFrom } from "./requirements/application.ts";

export type LoadedApplication = ApplicationModel & { source: "design" | "requirements" };

/** The Entity Classes folder, from the specs folder: `<project>/app/classes`. */
export const entityClassFolder = (specsDir: string) => path.join(path.dirname(path.resolve(specsDir)), "app", "classes");

/**
 * The application's model, from its specs folder. `entityClassDir` overrides where its Entity Classes are;
 * `entityDirs` and `useCaseDirs` override where an application without a design keeps its entities
 * and use cases (a workbench.json setting).
 */
export async function loadApplication(specsDir: string, { entityDirs, useCaseDirs, entityClassDir }: { entityDirs?: string[]; useCaseDirs?: string[]; entityClassDir?: string } = {}): Promise<LoadedApplication> {
  if (hasModel(specsDir)) {
    const model = loadModel(specsDir);
    await loadEntityClasses(model, entityClassDir ?? entityClassFolder(specsDir));
    return { ...model, source: "design" };
  }
  const folders = specFolders(path.join(specsDir, "requirements"));
  const entities = await loadEntitiesFrom(entityDirs ?? folders.entities);
  const authorization = path.join(modelFolder(specsDir), "authorization.json");
  applyAuthorizationFile(entities, authorization);
  const useCases = loadUseCasesFrom(useCaseDirs ?? folders.useCases);
  return {
    entities, useCases, rules: new Map(), pages: new Map(), roles: rolesFrom(authorization), capabilities: [],
    features: {}, realization: { realized: [], notRealized: [] }, files: [], source: "requirements",
  };
}

/** Loads each entity's Entity Class, and checks that every function a rule names is there. */
async function loadEntityClasses(model: ApplicationModel, dir: string) {
  const problems: string[] = [];
  for (const name of model.entities.keys()) {
    const file = [".ts", ".js", ".mjs"].map((ext) => path.join(dir, name + ext)).find((f) => fs.existsSync(f));
    if (!file) continue;
    try { model.entities.entityClasses.set(name, await import(pathToFileURL(file).href)); }
    catch (e) { problems.push(`${file}: ${(e as Error).message}`); }
    model.files.push(file);
  }
  for (const rule of model.rules.values()) {
    if (rule.kind !== "code" || !rule.method) continue;
    const entityClass = model.entities.entityClasses.get(rule.entity) as Record<string, unknown> | undefined;
    if (typeof entityClass?.[rule.method] !== "function") problems.push(`the rule ${rule.id} names ${rule.entity}.${rule.method}, which ${entityClass ? `${rule.entity}'s Entity Class does not export` : `has no Entity Class (${path.join(dir, rule.entity)}.ts)`}`);
  }
  if (problems.length) throw new ModelError(problems);
}
