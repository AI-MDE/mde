// Runtime import boundary: the meta component. It reads and loads the application's model:
// `loadApplication(specsDir)` from the design (src/meta/model.ts), or, for an application not yet
// designed, from its requirements (src/meta/requirements/). Where the model is kept and how it is
// put together are its to know. It depends on nothing in the engine, the store, or the HTTP layer.
export { loadApplication, entityClassFolder, appModuleFile } from "./src/meta/load.ts";
export type { LoadedApplication } from "./src/meta/load.ts";
export { loadModel, hasModel, modelFolder, ModelError } from "./src/meta/model.ts";
export type { ApplicationModel, RuleDefinition, RoleDefinition, PageDesign, Realization } from "./src/meta/model.ts";
export { applyAuthorizationFile } from "./src/meta/authorization-file.ts";
export { RULE_CONDITIONS, conditionHolds, whenHolds } from "./src/meta/conditions.ts";
export { deriveRelationships } from "./src/meta/relationships.ts";
// The application's other knowledge: architecture, roles' specs, the optional Feature catalog.
export { loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor } from "./src/meta/knowledge.ts";
// The requirement readers: for an application not yet designed, and the Workbench's capability pages.
export { loadEntities, entityNamesIn } from "./src/meta/requirements/entity.ts";
export { loadUseCases } from "./src/meta/requirements/use-case.ts";
export { loadCapabilities, abeFolders, CAPABILITY_RESERVED_FOLDERS } from "./src/meta/requirements/capability.ts";
export { specFolders, loadEntitiesFrom, loadUseCasesFrom } from "./src/meta/requirements/application.ts";
