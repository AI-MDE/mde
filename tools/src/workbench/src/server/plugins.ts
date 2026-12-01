// Runtime-only services. This module is reached through the lazy plugin.
import { CORE_CONTRACT, pick } from "./contracts.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { RuntimeContext as Ctx } from "./runtime-plugin.ts";
import { Annotations } from "../services/Annotations.ts";
import { PageAnnotationsService } from "../services/PageAnnotationsService.ts";
import { ArchitectureService } from "../services/ArchitectureService.ts";
import { RolesService } from "../services/RolesService.ts";
import { DesignService } from "../services/DesignService.ts";
import { DiagramService } from "../services/DiagramService.ts";
import { PagesService } from "../services/PagesService.ts";
import { handleDesignRoutes } from "../routes/design.ts";
import { handleAnnotationRoutes } from "../routes/annotations.ts";
import { handlePagesRoutes } from "../routes/pages.ts";
import { handleMiscRoutes } from "../routes/misc.ts";

type Dispatcher = (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<boolean>;

function miscAppMeta(ctx: Ctx) {
  return { uiModes: ctx.uiModes, packageInfo: ctx.packageInfo, startupNumber: ctx.startupNumber, instanceId: ctx.instanceId, appConfigPath: ctx.appConfigPath };
}

export const PLUGIN_CONTRACTS = {
  annotations: {
    name: "annotations",
    description: "Entity/use-case notes (Annotations) and page-anchored review comments (PageAnnotationsService).",
    requires: ["notes", "saveNotes", "appConfigDir", "annotationScreenshotsDir", "pageAnnotations", "savePageAnnotations"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const deps = pick(ctx, PLUGIN_CONTRACTS.annotations.requires);
      const notes = new Annotations(deps);
      const pageAnnotations = new PageAnnotationsService(deps);
      return { dispatch: (req, res, url) => handleAnnotationRoutes(req, res, url, pageAnnotations, notes) };
    },
  },
  design: {
    name: "design",
    description: "Entity/use-case schema designer (DesignService) and Architecture/Roles editing (the PATCH halves of misc.ts).",
    requires: ["uiModes", "entityDesign", "useCases", "entities", "architecture", "architectureFindings", "architectureFile", "rolesFile", "roles"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const designDeps = pick(ctx, PLUGIN_CONTRACTS.design.requires);
      const designService = ctx.executionEnabled ? new DesignService(designDeps) : null;
      const architectureDeps = [...CORE_CONTRACT.requires, ...PLUGIN_CONTRACTS.design.requires] as const;
      const architectureService = new ArchitectureService(pick(ctx, architectureDeps));
      const rolesService = new RolesService(pick(ctx, PLUGIN_CONTRACTS.design.requires));
      const appMeta = miscAppMeta(ctx);
      return {
        dispatch: async (req, res, url) => {
          if (await handleMiscRoutes(req, res, url, architectureService, rolesService, appMeta)) return true;
          return designService ? handleDesignRoutes(req, res, url, designService) : false;
        },
      };
    },
  },
  diagramPages: {
    name: "diagramPages",
    description: "Saved data-view pages, layout, and the ERD diagram (PagesService, DiagramService).",
    requires: ["applicationLayout", "saveLayout", "entityViews", "saveEntityViews", "pages", "entities", "entityFromPath", "diagram", "saveDiagram"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      if (!ctx.executionEnabled) return { dispatch: async () => false };
      const deps = pick(ctx, PLUGIN_CONTRACTS.diagramPages.requires);
      const diagramService = new DiagramService(deps);
      const pagesService = new PagesService(deps);
      return { dispatch: (req, res, url) => handlePagesRoutes(req, res, url, pagesService, diagramService) };
    },
  },
} as const;

export type PluginName = keyof typeof PLUGIN_CONTRACTS;

const PLUGIN_ORDER: PluginName[] = ["design", "annotations", "diagramPages"];

// Builds the plugins whose family (families.json's "serverPlugins") is on; a family switched off
// in workbench.config.json is not built.
export function buildPluginDispatchers(ctx: Ctx): Dispatcher[] {
  const isOn = (name: PluginName) => {
    const family = ctx.families.manifest.familyOfServerPlugin(name);
    return !family || ctx.families.isOn(family.id);
  };
  return PLUGIN_ORDER.filter(isOn).map((name) => PLUGIN_CONTRACTS[name].build(ctx).dispatch);
}
