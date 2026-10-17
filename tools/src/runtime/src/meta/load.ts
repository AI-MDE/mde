// The meta component's entry point: the application's model, wherever and however it is kept.
// An application with a design is loaded from its design alone (model.ts), with its Entity Classes,
// and an invalid design does not load. An application without a design yet (one from before the
// complete design) is read from its requirements by the older readers (requirements/), until it is
// designed.
//
// The application's own code for the runtime is one module, `app/backend/app.ts` (or `.js`, `.mjs`):
// its `entityClasses` export gives each entity's Entity Class (method/metamodel/design/entity-class.md),
// the functions that decide what no condition can say, by the names the entity's `code` rules give
// as their `method`. An application from before the module may keep an Entity Class per file,
// `app/classes/<Entity>.ts`. A rule naming a function that is not there is a problem in the model,
// like any other.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ApplicationModel } from "./model.ts";
import { hasModel, loadModel, modelFolder, rolesFrom, ModelError } from "./model.ts";
import { applyAuthorizationFile } from "./authorization-file.ts";
import { specFolders, loadEntitiesFrom, loadUseCasesFrom } from "./requirements/application.ts";

export type LoadedApplication = ApplicationModel & { source: "design" | "requirements" };

/** The Entity Classes folder of an application from before `app/backend/app.ts`: `<project>/app/classes`. */
export const entityClassFolder = (specsDir: string) => path.join(path.dirname(path.resolve(specsDir)), "app", "classes");
/** The application's module for the runtime: `<project>/app/backend/app.ts` (or .js, .mjs), when there is one. */
export const appModuleFile = (specsDir: string) => [".ts", ".js", ".mjs"].map((ext) => path.join(path.dirname(path.resolve(specsDir)), "app", "backend", "app" + ext)).find((f) => fs.existsSync(f));

/**
 * The application's model, from its specs folder. `entityClassDir` overrides where its Entity Classes are;
 * `entityDirs` and `useCaseDirs` override where an application without a design keeps its entities
 * and use cases (a workbench.json setting).
 */
export async function loadApplication(specsDir: string, { entityDirs, useCaseDirs, entityClassDir }: { entityDirs?: string[]; useCaseDirs?: string[]; entityClassDir?: string } = {}): Promise<LoadedApplication> {
  if (hasModel(specsDir)) {
    const model = loadModel(specsDir);
    await loadEntityClasses(model, entityClassDir ?? entityClassFolder(specsDir), appModuleFile(specsDir));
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

// A module as it is now: its URL names its modification time, so a changed file is loaded again
// (Node imports a URL once per process; the Workbench reloads the model when the files change).
const fresh = (file: string) => `${pathToFileURL(file).href}?v=${fs.statSync(file).mtimeMs}`;

/** Loads each entity's Entity Class (from the application's module, else its own file), and checks that every function a rule names is there. */
async function loadEntityClasses(model: ApplicationModel, dir: string, appFile?: string) {
  const problems: string[] = [];
  if (appFile) {
    try {
      const module = await import(fresh(appFile));
      const classes = (module.entityClasses ?? module.default?.entityClasses ?? {}) as Record<string, unknown>;
      for (const [name, entityClass] of Object.entries(classes)) {
        if (!model.entities.has(name)) problems.push(`${appFile}: entityClasses names ${name}, which is not a designed entity`);
        else model.entities.entityClasses.set(name, entityClass);
      }
      model.files.push(appFile);
    } catch (e) { problems.push(`${appFile}: ${(e as Error).message}`); }
  }
  for (const name of model.entities.keys()) {
    if (model.entities.entityClasses.has(name)) continue;
    const file = [".ts", ".js", ".mjs"].map((ext) => path.join(dir, name + ext)).find((f) => fs.existsSync(f));
    if (!file) continue;
    try { model.entities.entityClasses.set(name, await import(fresh(file))); }
    catch (e) { problems.push(`${file}: ${(e as Error).message}`); }
    model.files.push(file);
  }
  for (const rule of model.rules.values()) {
    if (rule.kind !== "code" || !rule.method) continue;
    const entityClass = model.entities.entityClasses.get(rule.entity) as Record<string, unknown> | undefined;
    if (typeof entityClass?.[rule.method] !== "function") problems.push(`the rule ${rule.id} names ${rule.entity}.${rule.method}, which ${entityClass ? `${rule.entity}'s Entity Class does not export` : `has no Entity Class (give it in app/backend/app.ts's entityClasses)`}`);
  }
  if (problems.length) throw new ModelError(problems);
}
