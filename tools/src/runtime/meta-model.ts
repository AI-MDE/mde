// Runtime import boundary: the model loader. It reads an application's Specs (entities, use
// cases, capabilities and their ABEs, roles, architecture, aspects) into the model the engine
// runs, and depends on nothing in the engine, the store, or the HTTP layer.
export { loadArchitecture, loadRoles, validateArchitecture, loadAspectCatalog, aspectsFor, loadFeatureCatalog, featuresFor } from "./src/meta-model/knowledge.ts";
export { loadEntities, entityNamesIn } from "./src/meta-model/entity.ts";
export { deriveRelationships } from "./src/meta-model/entity-markdown.ts";
export { loadUseCases } from "./src/meta-model/use-case.ts";
export { loadCapabilities, abeFolders, CAPABILITY_RESERVED_FOLDERS } from "./src/meta-model/capability.ts";
export { applyAuthorizationFile } from "./src/meta-model/authorization-file.ts";
export { RULE_CONDITIONS, conditionHolds, whenHolds } from "./src/meta-model/conditions.ts";
