// ArchitectureService: read/update the application's Architecture artifact (title, principles,
// constraints) via /architecture, re-validating against the entity/use-case model on every
// write and rejecting a change that would fail. Extracted from routes.js's inline
// /architecture GET/PATCH.
import fs from "node:fs";
import { validateArchitecture } from "../../../runtime/meta-model.ts";

interface Architecture { title?: string; principles?: string[]; constraints?: Record<string, unknown>; }

export interface ArchitectureServiceContext {
  architectureFile: string;
  architecture: Architecture;
  architectureFindings: unknown[];
  entities: Map<string, import("../../../runtime/model-types.ts").EntityDefinition>;
  useCases: Map<string, Record<string, any>>;
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class ArchitectureService {
  private readonly context: ArchitectureServiceContext;
  constructor(context: ArchitectureServiceContext) { this.context = context; }

  get() {
    return { architecture: this.context.architecture, findings: this.context.architectureFindings };
  }

  update(data: { title?: unknown; principles?: unknown; constraints?: unknown }) {
    if (data.title !== undefined && typeof data.title !== "string") throw badRequest("Architecture title must be text");
    if (data.principles !== undefined && (!Array.isArray(data.principles) || data.principles.some((x) => typeof x !== "string" || !x.trim()))) throw badRequest("Architecture principles must be non-empty text");
    if (data.constraints !== undefined && (!data.constraints || Array.isArray(data.constraints) || typeof data.constraints !== "object")) throw badRequest("Architecture constraints must be an object");
    const { architecture, entities, useCases, architectureFile } = this.context;
    const proposed: Architecture = {
      ...architecture,
      title: (data.title as string | undefined) ?? architecture.title,
      principles: (data.principles as string[] | undefined)?.map((x) => x.trim()) ?? architecture.principles,
      constraints: (data.constraints as Record<string, unknown> | undefined) ?? architecture.constraints,
    };
    const findings = validateArchitecture(proposed, entities, useCases);
    const failures = (findings as { status: string; subject: string; message: string }[]).filter((x) => x.status === "Fail");
    if (failures.length) throw badRequest("Architecture validation failed: " + failures.map((x) => x.subject + ": " + x.message).join("; "));
    fs.writeFileSync(architectureFile, JSON.stringify(proposed, null, 2));
    this.context.architecture = proposed;
    this.context.architectureFindings = findings;
    return { architecture: proposed, findings };
  }
}
