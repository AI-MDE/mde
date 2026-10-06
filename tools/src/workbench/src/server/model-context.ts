import fs from "node:fs";
import path from "node:path";
import type { CoreCtx } from "./context.ts";
import { MemoryStore, PostgresStore } from "../../../runtime/repository.ts";

// Merge entities/use-cases across every resolved slice directory into one combined Map, each
// still carrying sourceFiles (and, for entities, appClasses) so downstream code that writes
// back to an artifact's own file keeps working unmodified. A duplicate name across two slices
// throws rather than silently letting the later slice win, since that's a real authoring
// conflict, not something to guess at. Moved here from context.ts along with everything else
// runtime-dependent.
async function loadEntitiesAcrossSlices(directories: string[]) {
  const { loadEntities, entityNamesIn, deriveRelationships } = await import("../../../runtime/meta-model.ts");
  // Every folder's entity names are known to every folder (entities live in their ABE folders, and
  // relationships cross between them); the relationships one entity implies on another are derived
  // once all are loaded.
  const names = entityNamesIn(directories);
  const merged = Object.assign(new Map<string, import("../../../runtime/model-types.ts").EntityDefinition>(), { sourceFiles: new Map<string, string>(), appClasses: new Map<string, unknown>() });
  for (const directory of directories) {
    const loaded = await loadEntities(directory, names);
    for (const [name, entity] of loaded) {
      if (merged.has(name)) throw new Error(`Entity "${name}" is declared in more than one slice (also found under ${directory})`);
      merged.set(name, entity);
      merged.sourceFiles.set(name, loaded.sourceFiles.get(name));
      if (loaded.appClasses.has(name)) merged.appClasses.set(name, loaded.appClasses.get(name));
    }
  }
  deriveRelationships(merged);
  return merged;
}
async function loadUseCasesAcrossSlices(directories: string[]) {
  const { loadUseCases } = await import("../../../runtime/meta-model.ts");
  const merged = Object.assign(new Map<string, import("../../../runtime/model-types.ts").UseCaseDefinition>(), { sourceFiles: new Map<string, string>() });
  for (const directory of directories) {
    const loaded = loadUseCases(directory);
    for (const [name, useCase] of loaded) {
      if (merged.has(name)) throw new Error(`Use case "${name}" is declared in more than one slice (also found under ${directory})`);
      merged.set(name, useCase);
      merged.sourceFiles.set(name, loaded.sourceFiles.get(name));
    }
  }
  return merged;
}

// Knowledge mode reads declared concepts without loading application classes or
// constructing runtime stores, schema editors, or executable page stores.
export async function buildModelContext(core: CoreCtx) {
  const {
    loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor,
    loadNotes, saveNotes: saveNotesFile,
    loadDiagram, saveDiagram: saveDiagramFile,
    loadLayout, saveLayout: saveLayoutFile, loadEntityViews, saveEntityViews: saveEntityViewsFile,
    PageStore, loadCapabilities,
  } = await import("../../../runtime/meta-model.ts");
  const { EntityDesignService } = await import("../entity-design.ts");

  const executionEnabled = true;
  const entities = await loadEntitiesAcrossSlices(core.knowledgeDirs);
  const useCases = await loadUseCasesAcrossSlices(core.useCaseDirs);
  let architecture = loadArchitecture(core.architectureFile);
  let roles = loadRoles(core.rolesFile);
  let architectureFindings = validateArchitecture(architecture, entities, useCases) as { status: string; subject: string; message: string }[];
  const architectureFailures = architectureFindings.filter((x) => x.status === "Fail");
  if (architectureFailures.length) throw new Error("Architecture validation failed: " + architectureFailures.map((x) => x.subject + ": " + x.message).join("; "));

  // Initialization owns persistence and releases it if any later loader fails.
  let store: MemoryStore | PostgresStore | null = null;
  let saveData = () => {};
  try {
    {
      const { MemoryStore, PostgresStore, loadSeed, persistenceMode } = await import("../../../runtime/repository.ts");
      const persistence = persistenceMode(core.runtimeEnvironment);
      store = persistence === "postgres"
        ? await PostgresStore.connect(entities, { connectionString: core.runtimeEnvironment.DATABASE_URL })
        : new MemoryStore(entities);
      saveData = () => {
        if (persistence !== "json") return;
        fs.mkdirSync(path.dirname(core.dataFile), { recursive: true });
        fs.writeFileSync(core.dataFile, JSON.stringify(store.snapshot(), null, 2));
      };
      if (persistence === "json") {
        if (fs.existsSync(core.dataFile)) store.hydrate(JSON.parse(fs.readFileSync(core.dataFile, "utf8")));
        else if (fs.existsSync(core.seedFile)) { loadSeed(store, core.seedFile); saveData(); }
      }
      console.log(`Persistence: ${persistence}${persistence === "json" ? ` (${core.dataFile})` : ""}`);
    }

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
      entities, useCases, entityDesign, pages, store, saveData, entityFeatures, featureCatalog,
      executionEnabled,
      entityFromPath, modelObject, capabilities,
      dispose: async () => { if (store instanceof PostgresStore) await store.close(); store = null; },
      architecture, roles, architectureFindings,
      notes, saveNotes, diagram, saveDiagram, applicationLayout, saveLayout, entityViews, saveEntityViews,
    };
  } catch (error) { if (store instanceof PostgresStore) await store.close(); throw error; }
}

