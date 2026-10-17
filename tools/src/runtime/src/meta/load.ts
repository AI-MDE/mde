// The meta component's entry point: the application's model, wherever and however it is kept.
// An application with a design is loaded from its design alone (model.ts), and an invalid design
// does not load. An application without a design yet (one from before the complete design) is read
// from its requirements by the older readers (requirements/), until it is designed.
import path from "node:path";
import type { ApplicationModel } from "./model.ts";
import { hasModel, loadModel, modelFolder, rolesFrom } from "./model.ts";
import { applyAuthorizationFile } from "./authorization-file.ts";
import { specFolders, loadEntitiesFrom, loadUseCasesFrom } from "./requirements/application.ts";

export type LoadedApplication = ApplicationModel & { source: "design" | "requirements" };

/**
 * The application's model, from its specs folder. `entityDirs` and `useCaseDirs` override where an
 * application without a design keeps its entities and use cases (a workbench.json setting).
 */
export async function loadApplication(specsDir: string, { entityDirs, useCaseDirs }: { entityDirs?: string[]; useCaseDirs?: string[] } = {}): Promise<LoadedApplication> {
  if (hasModel(specsDir)) return { ...loadModel(specsDir), source: "design" };
  const folders = specFolders(path.join(specsDir, "requirements"));
  const entities = await loadEntitiesFrom(entityDirs ?? folders.entities);
  const authorization = path.join(modelFolder(specsDir), "authorization.json");
  applyAuthorizationFile(entities, authorization);
  const useCases = loadUseCasesFrom(useCaseDirs ?? folders.useCases);
  return { entities, useCases, rules: new Map(), pages: new Map(), roles: rolesFrom(authorization), capabilities: [], files: [], source: "requirements" };
}
