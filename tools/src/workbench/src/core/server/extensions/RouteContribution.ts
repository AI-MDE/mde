import type { IncomingMessage, ServerResponse } from "node:http";

/** A component's HTTP routes: answers the requests on its own paths, and only those. */
export interface RouteContribution {
  /** Writes the response and returns true when the request is on this component's paths; false otherwise. */
  handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean>;
}
