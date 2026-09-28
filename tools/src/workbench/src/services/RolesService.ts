// RolesService: read/update the application's Roles artifact (the actor list) via /roles.
// Extracted from routes.js's inline /roles GET/PATCH. Refuses to PATCH when roles is the
// per-file directory form (loadRoles), since that has no single JSON file to rewrite — each
// actor's own file is edited through FileService's putFile instead.
import fs from "node:fs";

interface RolesArtifact { actors: string[]; sourceFiles?: Map<string, string>; [key: string]: unknown; }

export interface RolesServiceContext {
  rolesFile: string;
  roles: RolesArtifact;
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class RolesService {
  private readonly context: RolesServiceContext;
  constructor(context: RolesServiceContext) { this.context = context; }

  get() {
    return { roles: this.context.roles };
  }

  update(data: { actors?: unknown }) {
    if (this.context.roles?.sourceFiles) throw badRequest("Roles are one file per actor here — edit that actor's own file instead of the combined list.");
    if (data.actors !== undefined && (!Array.isArray(data.actors) || data.actors.some((x) => typeof x !== "string" || !x.trim()))) throw badRequest("Actors must be a list of non-empty names");
    if (Array.isArray(data.actors) && new Set((data.actors as string[]).map((x) => x.trim())).size !== data.actors.length) throw badRequest("Actor names must be unique");
    const proposed = { ...this.context.roles, actors: (data.actors as string[] | undefined)?.map((x) => x.trim()) ?? this.context.roles.actors };
    fs.writeFileSync(this.context.rolesFile, JSON.stringify(proposed, null, 2));
    this.context.roles = proposed;
    return { roles: proposed };
  }
}
