import type { ServerResponse } from "node:http";

/**
 * Cross-origin access to the runtime's API (the model, entity data and operations, use cases), for
 * a generated frontend on a local development server, such as a prototype's React app on
 * localhost:5173. Only the runtime's routes are opened; the Workbench's own API, which edits project
 * files, never is. Local origins (localhost, 127.0.0.1, [::1]) are allowed by default; a configured
 * list (MDE_RUNTIME_ORIGINS: comma-separated, or *) replaces them.
 */
export class CorsPolicy {
  private static readonly LocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
  private readonly origins: readonly string[];

  constructor(configured: string | undefined = process.env.MDE_RUNTIME_ORIGINS) {
    this.origins = (configured || "").split(",").map((o) => o.trim()).filter(Boolean);
  }

  /** The origin to allow, echoed back, or null when it is not allowed. */
  allowedOrigin(origin: string | undefined): string | null {
    if (!origin) return null;
    if (this.origins.includes("*")) return origin;
    if (this.origins.length) return this.origins.includes(origin) ? origin : null;
    return CorsPolicy.LocalOrigin.test(origin) ? origin : null;
  }

  /** Sets the response headers that allow `origin`. */
  applyHeaders(res: ServerResponse, origin: string): void {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-role, x-actor");
  }
}
