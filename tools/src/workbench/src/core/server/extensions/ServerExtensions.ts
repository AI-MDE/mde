import type { IncomingMessage, ServerResponse } from "node:http";
import { ExtensionPoint } from "./ExtensionPoint.ts";
import type { RouteContribution } from "./RouteContribution.ts";
import type { DocumentEnhancer } from "./DocumentEnhancer.ts";
import type { SaveValidator } from "./SaveValidator.ts";
import type { PathResolver } from "./PathResolver.ts";
import type { RenderedDocument, SaveRefusal } from "./types.ts";

/**
 * The server's extension points for one project: where components plug into the core
 * (specs/architecture/workbench.md). The core calls these methods; it never names a
 * component. A component registers its contributions when its server plugin is built.
 */
export class ServerExtensions {
  readonly routes = new ExtensionPoint<RouteContribution>("routes");
  readonly documentEnhancers = new ExtensionPoint<DocumentEnhancer>("document enhancers");
  readonly saveValidators = new ExtensionPoint<SaveValidator>("save validators");
  readonly pathResolvers = new ExtensionPoint<PathResolver>("path resolvers");
  /** Files a component writes itself (absolute paths), which the live reload must not announce as changes. */
  readonly watchExclusions = new ExtensionPoint<string>("watch exclusions");

  /** Offers the request to each component's routes in turn; true once one has answered it. */
  async handleRoute(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    for (const route of this.routes.contributions()) if (await route.handle(req, res, url)) return true;
    return false;
  }

  /** The document with every applicable enhancer's additions, in registration order. */
  enhance(document: RenderedDocument): RenderedDocument {
    return this.documentEnhancers.contributions().reduce((current, enhancer) => (enhancer.appliesTo(current.path) ? enhancer.enhance(current) : current), document);
  }

  /** The first refusal of a validator that owns the file, or null when the save may proceed. */
  validateSave(file: string, content: string): SaveRefusal | null {
    for (const validator of this.saveValidators.contributions()) {
      if (!validator.appliesTo(file)) continue;
      const refusal = validator.validate(file, content);
      if (refusal) return refusal;
    }
    return null;
  }

  /** The file a component's address names, or null when no component knows it. */
  resolvePath(address: string): string | null {
    for (const resolver of this.pathResolvers.contributions()) {
      const file = resolver.resolve(address);
      if (file) return file;
    }
    return null;
  }
}
