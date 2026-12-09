// The contract between the core dispatcher and a family's server plugin (families.json; work/
// workbench enhancements.md, section 3.1). The core builds each plugin once per project with the
// core services it offers, then offers it every request the core's own leading routes did not
// answer. A plugin answers the requests on its own paths and returns false for every other one.
// A plugin imports its own family's routes and services and the core's, never another family's
// (test/plugin-boundary.test.js).
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Ctx } from "../context.ts";
import type { FileService } from "../../services/FileService.ts";
import type { FamilyId } from "../families.ts";
import type { ServerExtensions } from "../../core/server/extensions/ServerExtensions.ts";

// What the core offers a family's server plugin.
export interface CoreServices {
  readonly ctx: Ctx;
  readonly fileService: FileService;
}

export interface FamilyServerPlugin {
  readonly family: FamilyId;
  // Writes the response and returns true when the request is on this plugin's paths; false otherwise.
  handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean>;
  // Registers what the family adds at the core's other extension points, if anything.
  contribute?(extensions: ServerExtensions): void;
}
