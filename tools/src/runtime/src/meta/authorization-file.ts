// specs/design/authorization.json (method/metamodel/design/authorization.md): for each entity,
// each operation and the roles that may run it, derived from the use cases by `mde authorization`.
// An entity the file names gets exactly those grants: an operation it does not list is denied to
// every role. An entity it does not name keeps the Authorization table of its own spec, if any
// (applications from before the file).
import fs from "node:fs";
import type { EntityDefinition } from "../../model-types.ts";

type Grants = Record<string, Record<string, string>>;

/** Applies the authorization file, when there is one, to the loaded entities. Returns the entities it covered. */
export function applyAuthorizationFile(entities: Map<string, EntityDefinition>, file: string): string[] {
  if (!file || !fs.existsSync(file)) return [];
  const content = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  const byLowerName = new Map([...entities.keys()].map((name) => [name.toLowerCase(), name]));
  const covered: string[] = [];
  for (const [entityName, operations] of Object.entries(content)) {
    // `roles` names the roles (their titles), not an entity's grants.
    if (entityName.startsWith("$") || entityName === "roles") continue;
    const name = byLowerName.get(entityName.toLowerCase());
    if (!name) throw new Error(`${file}: "${entityName}" is not an entity`);
    if (!operations || typeof operations !== "object" || Array.isArray(operations)) throw new Error(`${file}: "${entityName}" must map each operation to its roles`);
    const entity = entities.get(name)! as EntityDefinition & { authorization?: Grants };
    const known = Object.keys(entity.operations || {});
    const authorization: Grants = Object.fromEntries(known.map((op) => [op, {}]));
    for (const [operation, roles] of Object.entries(operations as Record<string, unknown>)) {
      if (!Array.isArray(roles) || roles.some((r) => typeof r !== "string")) throw new Error(`${file}: ${entityName}.${operation} must list role names`);
      // Read covers get and list; an operation split by target state (close -> closeCompleted,
      // closeCancelled) takes the grants of its name — the same rule as the spec's own table.
      const split = known.filter((o) => o !== operation && o.startsWith(operation) && /^[A-Z]/.test(o.slice(operation.length)));
      const targets = operation === "read" ? ["get", "list"] : split.length && !known.includes(operation) ? split : [operation];
      for (const target of targets) {
        authorization[target] ??= {};
        for (const role of roles as string[]) authorization[target][role] = "Yes";
      }
    }
    entity.authorization = authorization;
    covered.push(name);
  }
  return covered;
}
