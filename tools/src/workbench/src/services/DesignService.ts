// DesignService: the schema DESIGNER — structural edits to an entity's or use case's own
// definition (attributes, operations, steps), as opposed to editing its instance DATA. Entity
// design is delegated to entity-design.ts's EntityDesignService (propose/check/commit
// validation pipeline, unchanged); use-case design was inline validation + direct file write in
// routes.js, moved here as-is. Both are gated by uiModes.designEditorMode — the entity/use-case
// schema DESIGNER being reachable at all (not the entity DATA editor, which is a separate,
// ungated concern).
import fs from "node:fs";
import { validateArchitecture } from "../../../runtime/meta-model.ts";

interface UseCase { name: string; goal: string; steps: unknown[]; type: string; [key: string]: unknown; }
interface UseCaseMap extends Map<string, UseCase> { sourceFiles: Map<string, string>; }
interface EntityDesignServiceLike { update(name: string, changes: unknown): { entity: unknown; findings: unknown[] }; }

export interface DesignServiceContext {
  uiModes?: { designEditorMode?: boolean };
  entityDesign: EntityDesignServiceLike;
  useCases: UseCaseMap;
  entities: Map<string, import("../../../runtime/model-types.ts").EntityDefinition>;
  architecture: unknown;
  architectureFindings: unknown[];
}

function forbidden(message: string) { return Object.assign(new Error(message), { status: 403 }); }
function notFound(message: string) { return Object.assign(new Error(message), { status: 404 }); }
function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }
function conflict(message: string) { return Object.assign(new Error(message), { status: 409 }); }

export class DesignService {
  private readonly context: DesignServiceContext;
  constructor(context: DesignServiceContext) { this.context = context; }

  private assertEnabled(label: string) {
    if (this.context.uiModes?.designEditorMode === false) throw forbidden(`The ${label} designer is disabled for this application.`);
  }

  updateEntity(name: string, changes: unknown) {
    this.assertEnabled("entity");
    const result = this.context.entityDesign.update(name, changes);
    this.context.architectureFindings = result.findings;
    return { ...(result.entity as object), findings: result.findings };
  }

  updateUseCase(originalName: string, data: Partial<UseCase>) {
    this.assertEnabled("use case");
    const { useCases, entities, architecture } = this.context;
    const existing = useCases.get(originalName);
    if (!existing) throw notFound("Unknown use case");
    const proposed: UseCase = { ...existing, ...data, type: "use-case" };
    if (!proposed.name?.trim() || !proposed.goal?.trim() || !Array.isArray(proposed.steps)) throw badRequest("Use case name, goal, and steps are required");
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(proposed.name)) throw badRequest("Use case name must start with a letter and contain only letters, numbers, underscores, or hyphens");
    if (proposed.name !== originalName && useCases.has(proposed.name)) throw conflict("A use case named " + proposed.name + " already exists");

    const candidate = new Map(useCases) as UseCaseMap;
    candidate.delete(originalName);
    candidate.set(proposed.name, proposed);
    const findings = validateArchitecture(architecture, entities, candidate) as { status: string; subject: string; message: string }[];
    const failures = findings.filter((x) => x.status === "Fail");
    if (failures.length) throw badRequest("Architecture validation failed: " + failures.map((x) => x.subject + ": " + x.message).join("; "));

    const source = useCases.sourceFiles.get(originalName)!;
    const temporary = source + ".tmp";
    fs.writeFileSync(temporary, JSON.stringify(proposed, null, 2) + "\n");
    fs.renameSync(temporary, source);
    useCases.delete(originalName);
    useCases.set(proposed.name, proposed);
    useCases.sourceFiles.delete(originalName);
    useCases.sourceFiles.set(proposed.name, source);
    this.context.architectureFindings = findings;
    return proposed;
  }
}
