// Runtime import boundary — "meta-model" category. Mirrors the old @mdex/runtime package's
// "./meta-model/*" export map entry (see api.ts's own header for why this boundary exists).
// Only the exports workbench actually consumes are re-exported here — not a blanket "export
// everything from every meta-model module," so this file also documents exactly what workbench
// depends on from runtime's meta-model layer.
export { loadArchitecture, loadRoles, validateArchitecture, loadAspectCatalog, aspectsFor, loadFeatureCatalog, featuresFor } from "./src/meta-model/knowledge.ts";
export { loadEntities, entityNamesIn } from "./src/meta-model/entity.ts";
export { deriveRelationships } from "./src/meta-model/entity-markdown.ts";
export { loadUseCases } from "./src/meta-model/use-case.ts";
export { loadCapabilities } from "./src/meta-model/capability.ts";
export { loadNotes, saveNotes } from "./src/meta-model/notes.ts";
export { loadDiagram, saveDiagram, validDiagram } from "./src/meta-model/diagram.ts";
export { loadLayout, saveLayout, loadEntityViews, saveEntityViews, validLayout, ENTITY_VIEW_KINDS, normalizeEntityView } from "./src/meta-model/layout.ts";
export { PageStore, pageFields, pagePanels } from "./src/meta-model/pages.ts";
