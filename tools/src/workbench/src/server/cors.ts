// Cross-origin access to the runtime's API (the model, entity data and operations, use cases),
// for a generated frontend on a local development server, such as a prototype's React app on
// localhost:5173. Only the runtime's routes are opened; the Workbench's own API, which edits
// project files, never is. Local origins (localhost, 127.0.0.1, [::1]) are allowed by default;
// MDE_RUNTIME_ORIGINS (comma-separated, or *) replaces them.
import type { ServerResponse } from "node:http";

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function allowedOrigin(origin: string | undefined, configured = process.env.MDE_RUNTIME_ORIGINS): string | null {
  if (!origin) return null;
  const origins = (configured || "").split(",").map((o) => o.trim()).filter(Boolean);
  if (origins.includes("*")) return origin;
  return origins.includes(origin) || (!origins.length && LOCAL_ORIGIN.test(origin)) ? origin : null;
}

export function setCorsHeaders(res: ServerResponse, origin: string) {
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-role, x-actor");
}
