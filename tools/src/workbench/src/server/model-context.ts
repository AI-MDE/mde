import fs from "node:fs";
import path from "node:path";
import type { CoreCtx } from "./context.ts";

// Knowledge mode reads declared concepts without loading application classes or
// constructing runtime stores, schema editors, or executable page stores.
export async function buildModelContext(core: CoreCtx) {
  const {
    loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor, loadCapabilities, applyAuthorizationFile,
    specFolders, loadEntitiesFrom, loadUseCasesFrom,
  } = await import("../../../runtime/meta-model.ts");
  // The Workbench's own design data: notes, the ERD layout, page layouts and definitions.
  const { loadNotes, saveNotes: saveNotesFile } = await import("../design-data/notes.ts");
  const { loadDiagram, saveDiagram: saveDiagramFile } = await import("../design-data/diagram.ts");
  const { loadLayout, saveLayout: saveLayoutFile, loadEntityViews, saveEntityViews: saveEntityViewsFile } = await import("../design-data/layout.ts");
  const { PageStore } = await import("../design-data/pages.ts");
  const { EntityDesignService } = await import("../entity-design.ts");

  const executionEnabled = true;
  const folders = specFolders(core.requirementsDir);
  const entities = await loadEntitiesFrom(core.entityDirs ?? folders.entities);
  // Who may run each operation: specs/design/authorization.json, derived from the use cases.
  if (core.requirementsDir) applyAuthorizationFile(entities, path.join(path.dirname(core.requirementsDir), "design", "authorization.json"));
  const useCases = loadUseCasesFrom(core.useCaseDirs ?? folders.useCases);
  let architecture = loadArchitecture(core.architectureFile);
  let roles = loadRoles(core.rolesFile);
  let architectureFindings = validateArchitecture(architecture, entities, useCases) as { status: string; subject: string; message: string }[];
  const architectureFailures = architectureFindings.filter((x) => x.status === "Fail");
  if (architectureFailures.length) throw new Error("Architecture validation failed: " + architectureFailures.map((x) => x.subject + ": " + x.message).join("; "));

  // The application's data: the JSON store (app/data/data.json), run by the engine. On a first
  // start (no data file) the seed loads, as one transaction, so the data file is written once.
  const { JsonStore, persistenceMode } = await import("../../../runtime/store.ts");
  const { createEngine, loadSeed } = await import("../../../runtime/engine.ts");
  persistenceMode(core.runtimeEnvironment);
  const store = new JsonStore({ entities }, core.dataFile);
  const engine = createEngine({ entities, useCases, store });
  if (!store.load() && fs.existsSync(core.seedFile)) await store.transaction(() => loadSeed(engine, core.seedFile));
  console.log(`Persistence: json (${core.dataFile})`);
  {

    let notes = loadNotes(core.notesFile);
    const saveNotes = () => saveNotesFile(core.notesFile, notes);
    let diagram = loadDiagram(core.diagramFile);
    const saveDiagram = () => saveDiagramFile(core.diagramFile, diagram);
    let applicationLayout = loadLayout(core.layoutFile);
    const saveLayout = () => saveLayoutFile(core.layoutFile, applicationLayout);
    let entityViews = loadEntityViews(core.entityViewsFile);
    const saveEntityViews = () => saveEntityViewsFile(core.entityViewsFile, entityViews);
    const featureCatalog = loadFeatureCatalog(core.featureCatalogFile);
    const entityFeatures = featuresFor(featureCatalog, "entity");

    function entityFromPath(segment: string): string | undefined {
      if (!segment) return undefined;
      const wanted = decodeURIComponent(segment).toLowerCase();
      return [...entities.keys()].find((name: string) => name.toLowerCase() === wanted || `${name.toLowerCase()}s` === wanted);
    }
    function modelObject() { return Object.fromEntries(entities); }
    // Read on each call: capability overviews and data model pages are edited while the Workbench runs.
    function capabilities() {
      return core.requirementsDir ? loadCapabilities(core.requirementsDir, entities.sourceFiles, core.appConfigDir) : [];
    }

    const entityDesign = new EntityDesignService({ entities, useCases, architecture: () => architecture, roles: () => roles, entityFeatures });
    const pages = new PageStore({ pagesDirectories: core.pageDirs, entities, getArchitecture: () => architecture });

    return {
      entities, useCases, entityDesign, pages, store, engine, entityFeatures, featureCatalog,
      executionEnabled,
      entityFromPath, modelObject, capabilities,
      dispose: async () => {},
      architecture, roles, architectureFindings,
      notes, saveNotes, diagram, saveDiagram, applicationLayout, saveLayout, entityViews, saveEntityViews,
    };
  }
}

