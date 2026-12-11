// How `mde check-app` acts as each role (mde specs/design/tools/check-app.md): with no logins (AUTH_MODE=none) the role is
// named in the address (`?role=<role>`), as a person picks it; with logins, a development session for a user holding the
// role (`POST /api/__mde/session`, the login bypass), sent as a bearer token on every request the page makes.

export type RoleAccess = { role: string; query: string; headers: Record<string, string> };

export class RoleSessions {
  readonly #url: string;
  readonly #logins: boolean;

  constructor(url: string, logins: boolean) {
    this.#url = url;
    this.#logins = logins;
  }

  /** How to act as `role`; an error saying why when no session can be had (no user holds the role). */
  async as(role: string): Promise<RoleAccess> {
    if (!this.#logins) return { role, query: `role=${encodeURIComponent(role)}`, headers: {} };
    const r = await fetch(`${this.#url}/api/__mde/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    if (!r.ok) throw new Error(`no session for the role ${role}: ${r.status} ${await r.text()} (a user holding it, from the seed; the login bypass, AUTH_BYPASS=1)`);
    const { token } = await r.json() as { token: string };
    return { role, query: "", headers: { Authorization: `Bearer ${token}` } };
  }

  /** The headers for reading /meta: the first role's, since every route but /health needs someone. */
  async readerHeaders(roles: string[]): Promise<Record<string, string>> {
    if (!this.#logins) return roles[0] ? { "x-role": roles[0] } : {};
    return roles[0] ? (await this.as(roles[0])).headers : {};
  }
}
