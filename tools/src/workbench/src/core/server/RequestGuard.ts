import type { IncomingMessage } from "node:http";
import net from "node:net";
import { CorsPolicy } from "./CorsPolicy.ts";

/** Why a request was refused. */
export const RefusalReason = {
  UnknownHost: "unknown-host",
  CrossSite: "cross-site",
} as const;
export type RefusalReason = (typeof RefusalReason)[keyof typeof RefusalReason];

/**
 * The first check every request meets, before anything else reads it.
 *
 * - **The Host header** must name this machine (localhost, a loopback or any IP address) or a host
 *   the configuration names. A DNS-rebinding page reaches the Workbench under its own domain
 *   name, so its requests carry that name and are refused.
 * - **A cross-site request** (the browser's `Sec-Fetch-Site: cross-site`) is refused, unless the
 *   runtime's CORS policy allows its origin. That stops another web page from making the
 *   Workbench act, even with a plain link or image, which sends no Origin header.
 *
 * Requests from the Workbench's own pages are same-origin; those from a generated frontend on a
 * local development server are same-site (localhost on another port); a typed URL is `none`.
 * Clients that send no `Sec-Fetch-Site` (command-line tools, tests) are not browsers acting for
 * another site, and pass that check.
 */
export class RequestGuard {
  private static readonly LoopbackNames = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
  private readonly hosts: ReadonlySet<string>;
  private readonly cors: CorsPolicy;

  /**
   * @param allowedHosts host names allowed besides this machine's (MDE_WORKBENCH_ALLOWED_HOSTS,
   *   comma-separated), and the host the server listens on when it is a name
   */
  constructor(allowedHosts: readonly string[] = [], cors: CorsPolicy = new CorsPolicy()) {
    this.hosts = new Set(allowedHosts.map((h) => h.trim().toLowerCase()).filter(Boolean));
    this.cors = cors;
  }

  /** Builds the guard from the environment and the host the server listens on. */
  static fromEnvironment(listenHost: string, environment: NodeJS.ProcessEnv = process.env): RequestGuard {
    const configured = (environment.MDE_WORKBENCH_ALLOWED_HOSTS || "").split(",");
    return new RequestGuard([...configured, listenHost], new CorsPolicy(environment.MDE_RUNTIME_ORIGINS));
  }

  /** Why the request must be refused, or null when it may proceed. */
  refusal(req: IncomingMessage): RefusalReason | null {
    if (!this.knownHost(req.headers.host)) return RefusalReason.UnknownHost;
    const site = String(req.headers["sec-fetch-site"] || "").toLowerCase();
    if (site === "cross-site" && !this.cors.allowedOrigin(this.headerValue(req.headers.origin) || undefined)) return RefusalReason.CrossSite;
    return null;
  }

  private knownHost(header: string | undefined): boolean {
    if (!header) return true; // HTTP/1.0 clients; a browser always sends Host
    const name = this.hostName(header);
    if (RequestGuard.LoopbackNames.has(name) || this.hosts.has(name)) return true;
    return net.isIP(name.replace(/^\[|\]$/g, "")) !== 0;
  }

  private hostName(header: string): string {
    const value = header.trim().toLowerCase();
    if (value.startsWith("[")) return value.slice(0, value.indexOf("]") + 1);
    return value.replace(/:\d+$/, "");
  }

  private headerValue(value: string | string[] | undefined): string | null {
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
  }
}
