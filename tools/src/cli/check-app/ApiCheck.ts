// The API part of `mde check-app` (mde specs/design/tools/check-app.md), against the scratch application (ScratchApp):
// what the design says each role may do, called as that role, the answer compared with it. Nothing is made up: the
// expectations are the model's (each operation's grants by role, each transition's `from` states), as /model serves it.
//
//   - each entity's list and one record: 200 for a role granted, 403 for one not;
//   - each change a role is not granted (create, update, delete, a transition or a custom operation): 403;
//   - each transition: refused from a state it does not leave, and accepted from one it does (by a role granted it),
//     the record then in its `to` state.
// A grant marked Conditional is the application's own decision per record: called, its answer recorded, not judged.
import type { RoleSessions } from "./RoleSessions.ts";

type Json = Record<string, any>;
export type ApiResult = { role: string; entity: string; operation: string; call: string; expected: string; got: number | null; status: "passed" | "failed" | "noted"; note?: string };

export class ApiCheck {
  readonly #url: string;
  readonly #sessions: RoleSessions;
  readonly #roles: string[];
  readonly #results: ApiResult[] = [];

  constructor({ url, sessions, roles }: { url: string; sessions: RoleSessions; roles: string[] }) {
    this.#url = url;
    this.#sessions = sessions;
    this.#roles = roles;
  }

  async run(): Promise<ApiResult[]> {
    const headers = new Map<string, Record<string, string>>();
    for (const role of this.#roles) {
      try { const access = await this.#sessions.as(role); headers.set(role, { ...access.headers, ...(access.query ? { "x-role": role } : {}) }); }
      catch (error) { this.#results.push({ role, entity: "-", operation: "-", call: "session", expected: "a session", got: null, status: "failed", note: (error as Error).message }); }
    }
    const reader = headers.get(this.#roles[0]) ?? {};
    const model = await (await fetch(`${this.#url}/model`, { headers: reader })).json() as Json;
    for (const [entity, e] of Object.entries(model) as [string, Json][]) {
      const grants = (op: string, role: string): string => e.authorization?.[op]?.[role] ?? (e.authorization ? "No" : "Yes");
      const lister = this.#roles.find((r) => headers.has(r) && grants("list", r) === "Yes");
      const records: Json[] = lister ? await this.#json("GET", `/api/${entity}`, headers.get(lister)!) ?? [] : [];
      const one = records[0];
      for (const role of this.#roles) {
        const h = headers.get(role);
        if (!h) continue;
        for (const [op, o] of Object.entries(e.operations ?? {}) as [string, Json][]) {
          const grant = grants(op, role);
          if (o.action === "list") await this.#expect(role, entity, op, "GET", `/api/${entity}`, h, grant);
          else if (o.action === "get" && one) await this.#expect(role, entity, op, "GET", `/api/${entity}/${encodeURIComponent(one.id)}`, h, grant);
          else if (grant !== "Yes") {
            // a change the role is not granted: refused before anything is written
            const call = o.action === "create" ? ["POST", `/api/${entity}`, {}] as const
              : o.action === "update" && one ? ["PATCH", `/api/${entity}/${encodeURIComponent(one.id)}`, {}] as const
              : o.action === "delete" && one ? ["DELETE", `/api/${entity}/${encodeURIComponent(one.id)}`, undefined] as const
              : one && o.action !== "get" ? ["POST", `/api/${entity}/${encodeURIComponent(op)}`, { id: one.id }] as const : null;
            if (call) await this.#expect(role, entity, op, call[0], call[1], h, grant, call[2]);
          }
        }
      }
      this.#strayValues(entity, e, records);
      await this.#transitions(entity, e, records, headers, grants);
    }
    return this.#results;
  }

  /** Each enum attribute's records against its declared values: a value the design doesn't declare (data written before
   *  the values were, a placeholder, a word where a code is declared) is shown as written and offered by no filter or
   *  choice. Compared as written, never loosely; the state attribute is the transitions' to judge. */
  #strayValues(entity: string, e: Json, records: Json[]) {
    for (const [attr, a] of Object.entries(e.attributes ?? {}) as [string, Json][]) {
      const declared: string[] = a?.values ?? [];
      if (!declared.length || attr === e.stateAttribute) continue;
      const strays = [...new Set(records.map((r) => r[attr]).filter((v) => v != null && v !== "" && !declared.includes(String(v))).map(String))];
      if (strays.length) this.#results.push({ role: "-", entity, operation: "values", call: `the records' ${attr}`, expected: `one of ${declared.join(", ")}`, got: null, status: "failed",
        note: `${strays.length} value${strays.length === 1 ? "" : "s"} the design doesn't declare: ${strays.slice(0, 6).join(", ")}${strays.length > 6 ? ", …" : ""}` });
    }
  }

  /** Each transition, by a role granted it: refused from a state it doesn't leave, accepted from one it does. */
  async #transitions(entity: string, e: Json, records: Json[], headers: Map<string, Record<string, string>>, grants: (op: string, role: string) => string) {
    const stateOf = (r: Json) => (e.stateAttribute ? r[e.stateAttribute] : undefined);
    // A record whose state is none of the entity's declared states: the design and its data spell them differently, so
    // no transition can ever match it (compared as written, never loosely).
    const declared: string[] = e.states?.values ?? [];
    const strays = [...new Set(records.map(stateOf).filter((v) => v !== undefined && declared.length && !declared.includes(v)))];
    if (strays.length) this.#results.push({ role: "-", entity, operation: "states", call: `the records' ${e.stateAttribute}`, expected: `one of ${declared.join(", ")}`, got: null, status: "failed",
      note: `records in states the design doesn't declare: ${strays.join(", ")} (spelled differently from the States?)` });
    for (const [name, t] of Object.entries(e.transitions ?? {}) as [string, Json][]) {
      const op = t.operation ?? name;
      const role = this.#roles.find((r) => headers.has(r) && grants(op, r) === "Yes");
      if (!role) continue;
      const from: string[] = [].concat(t.from ?? []);
      // a transition from a state the design doesn't declare ("Planned, Active" written as one state) is never offered
      const undeclared = declared.length ? from.filter((s) => !declared.includes(s)) : [];
      if (undeclared.length) {
        this.#results.push({ role, entity, operation: op, call: `POST /api/${entity}/${op}`, expected: `from one of ${declared.join(", ")}`, got: null, status: "failed",
          note: `its transition leaves from ${undeclared.map((s) => `"${s}"`).join(", ")}, not a state the design declares: it can never run (one transition per from-state)` });
        continue;
      }
      const wrong = records.find((r) => stateOf(r) !== undefined && !from.includes(stateOf(r)));
      if (wrong) {
        const got = await this.#status("POST", `/api/${entity}/${encodeURIComponent(op)}`, headers.get(role)!, { id: wrong.id });
        this.#results.push({ role, entity, operation: op, call: `POST /api/${entity}/${op} from ${stateOf(wrong)}`, expected: "refused (4xx)", got, status: got !== null && got >= 400 && got < 500 ? "passed" : "failed", ...(got !== null && got < 400 ? { note: "accepted from a state the design says it doesn't leave" } : {}) });
      }
      const right = records.find((r) => from.includes(stateOf(r)));
      if (!right) { this.#results.push({ role, entity, operation: op, call: `POST /api/${entity}/${op}`, expected: `accepted from ${from.join(" or ")}`, got: null, status: "noted", note: `no record in ${from.join(" or ")} in the sample data to try it on` }); continue; }
      const got = await this.#status("POST", `/api/${entity}/${encodeURIComponent(op)}`, headers.get(role)!, { id: right.id });
      const after = await this.#json("GET", `/api/${entity}/${encodeURIComponent(right.id)}`, headers.get(role)!);
      const reached = after && stateOf(after) === t.to;
      this.#results.push({ role, entity, operation: op, call: `POST /api/${entity}/${op} from ${stateOf(right)}`, expected: `accepted, then ${t.to}`, got,
        status: got === 200 && reached ? "passed" : "failed", ...(got === 200 && !reached ? { note: `accepted, but the record is ${after ? stateOf(after) : "unreadable"}, not ${t.to}` } : got !== 200 ? { note: "refused from a state the design says it leaves (a rule may hold it: see the answer)" } : {}) });
      if (got === 200) right[e.stateAttribute] = t.to;   // the scratch record has moved on
    }
  }

  async #expect(role: string, entity: string, op: string, method: string, path: string, headers: Record<string, string>, grant: string, body?: unknown) {
    const got = await this.#status(method, path, headers, body);
    if (grant === "Conditional") { this.#results.push({ role, entity, operation: op, call: `${method} ${path}`, expected: "the application's decision", got, status: "noted" }); return; }
    const allowed = grant === "Yes";
    const passed = allowed ? got !== null && got < 400 : got === 403;
    this.#results.push({ role, entity, operation: op, call: `${method} ${path}`, expected: allowed ? "allowed" : "refused (403)", got, status: passed ? "passed" : "failed" });
  }

  async #status(method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<number | null> {
    try {
      const r = await fetch(`${this.#url}${path}`, { method, headers: { ...headers, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
      await r.text();
      return r.status;
    } catch { return null; }
  }

  async #json(method: string, path: string, headers: Record<string, string>): Promise<any> {
    try { const r = await fetch(`${this.#url}${path}`, { method, headers }); return r.ok ? await r.json() : null; } catch { return null; }
  }
}
