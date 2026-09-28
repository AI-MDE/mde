import type { IncomingMessage, ServerResponse } from "node:http";
import { send } from "../server/http.ts";
import type { NavigationService } from "../services/NavigationService.ts";
import type { ConceptService } from "../services/ConceptService.ts";

// Tree/navigation/search + concept types/tags/graph views.
export async function handleNavigationRoutes(req: IncomingMessage, res: ServerResponse, url: URL, navigationService: NavigationService, conceptService: ConceptService): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/features") { send(res, 200, navigationService.features()); return true; }
  if (req.method === "GET" && url.pathname === "/navigation") { send(res, 200, navigationService.navigation()); return true; }
  if (req.method === "GET" && url.pathname === "/api/tree") { send(res, 200, navigationService.tree()); return true; }
  if (req.method === "GET" && url.pathname === "/api/search") {
    const q = url.searchParams.get("q") || "";
    const scope = url.searchParams.get("scope") || "all";
    send(res, 200, navigationService.search(q, scope));
    return true;
  }
  if (req.method === "GET" && url.pathname === "/api/concept-types") { send(res, 200, conceptService.types()); return true; }
  if (req.method === "GET" && url.pathname === "/api/concept-tags") { send(res, 200, conceptService.tags()); return true; }
  if (req.method === "GET" && url.pathname === "/api/concept-graph") { send(res, 200, conceptService.graph()); return true; }
  return false;
}
