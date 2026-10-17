import fs from "node:fs";
import path from "node:path";
import type { CoreCtx } from "./context.ts";
import { knowledgeRoot } from "../../../paths.mjs";

// Knowledge mode reads declared concepts without loading application classes or
// constructing runtime stores, schema editors, or executable page stores.
export async function buildModelContext(core: CoreCtx) {
  const {
    loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor, loadCapabilities, loadApplication,
  } = await import("@ai-mde/runtime/meta");
  // The Workbench's own design data: notes, the ERD layout, page layouts and definitions.
  const { loadNotes, saveNotes: saveNotesFile } = await import("../design-data/notes.ts");
  const { loadDiagram, saveDiagram: saveDiagramFile } = await import("../design-data/diagram.ts");
  const { loadLayout, saveLayout: saveLayoutFile, loadEntityViews, saveEntityViews: saveEntityViewsFile } = await import("../design-data/layout.ts");
  const { PageStore } = await import("../design-data/pages.ts");
  const { EntityDesignService } = await import("../entity-design.ts");

  const executionEnabled = true;
  // The application's model, from the runtime's meta component: its design, or, for an application
  // not yet designed, its requirements. Where it is kept is the meta component's to know.
  const model = await loadApplication(path.dirname(core.requirementsDir), { entityDirs: core.entityDirs ?? undefined, useCaseDirs: core.useCaseDirs ?? undefined, methodDir: path.join(knowledgeRoot, "method") });
  const { entities, useCases } = model;
  console.log(`Model: ${model.source === "design" ? `the design (${model.capabilities.length} capabilities)` : "the requirements (no design yet)"}`);
  let architecture = loadArchitecture(core.architectureFile);
  let roles = loadRoles(core.rolesFile);
  let architectureFindings = validateArchitecture(architecture, entities, useCases) as { status: string; subject: string; message: string }[];
  const architectureFailures = architectureFindings.filter((x) => x.status === "Fail");
  if (architectureFailures.length) throw new Error("Architecture validation failed: " + architectureFailures.map((x) => x.subject + ": " + x.message).join("; "));

  // The application's data, in the store the project's .env asks for (MDE_PERSISTENCE): the JSON
  // store (app/data/data.json), or the application's PostgreSQL database.
  const { createStore, persistenceMode } = await import("@ai-mde/runtime/store");
  const { createEngine } = await import("@ai-mde/runtime/engine");
  const persistence = persistenceMode(core.runtimeEnvironment);
  const store = createStore({ entities }, core.runtimeEnvironment, core.dataFile);
  const engine = createEngine({ entities, useCases, store });
  // The records are the application's runtime's (app-runtime.ts): the Workbench reads the data here,
  // never seeds or writes it, so the runtime keeps the one copy.
  store.load();
  console.log(`Persistence: ${persistence === "postgres" ? `postgres (${core.runtimeEnvironment.DATABASE_URL ? "DATABASE_URL" : core.runtimeEnvironment.DB_NAME})` : `json (${core.dataFile})`}`);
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
      model, entities, useCases, entityDesign, pages, store, engine, entityFeatures, featureCatalog,
      executionEnabled,
      entityFromPath, modelObject, capabilities,
      dispose: async () => { await (store as { close?: () => Promise<void> }).close?.(); },
      architecture, roles, architectureFindings,
      notes, saveNotes, diagram, saveDiagram, applicationLayout, saveLayout, entityViews, saveEntityViews,
    };
  }
}

