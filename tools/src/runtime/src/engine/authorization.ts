// The entity's Authorization table (operation × role → Yes / No / Conditional), decided for one
// request's role. Roles match the table whatever their case: a table headed "Dispatcher" grants
// a request that names "dispatcher".
import { conditionHolds } from "../meta-model/conditions.ts";
import { forbidden } from "./errors.ts";

type Grant = string | { value?: string; rule?: string } | undefined;
type Entity = { name: string; authorization?: Record<string, Record<string, Grant>>; rules?: Record<string, { when?: Record<string, unknown> } & Record<string, unknown>> };

function grantFor(byRole: Record<string, Grant>, role: string): Grant {
  if (Object.hasOwn(byRole, role)) return byRole[role];
  const wanted = role.toLowerCase();
  const key = Object.keys(byRole).find((r) => r.toLowerCase() === wanted);
  return key === undefined ? undefined : byRole[key];
}

function conditionalRuleHolds(entity: Entity, ruleName: string, record: Record<string, unknown> = {}) {
  const rule = entity.rules?.[ruleName];
  if (!rule?.when) return false;
  return Object.entries(rule.when).every(([field, condition]) => {
    if (condition === null || typeof condition !== "object") return record[field] === condition;
    const outcome = conditionHolds(record, field, condition as { condition?: string; value?: unknown });
    return outcome.supported && outcome.holds;
  });
}

/** Whether `role` may run `operationName` on `entity` (for `record`, when the grant is conditional), and why. */
export function authorizationDecision(entity: Entity, operationName: string, role: string, record?: Record<string, unknown>) {
  const byRole = entity.authorization?.[operationName];
  if (!byRole) return { allowed: true, reason: "No authorization policy is declared." };
  if (!role) return { allowed: false, reason: `A role is required for ${entity.name}.${operationName}.` };
  const grant = grantFor(byRole, role);
  if (grant === "Yes") return { allowed: true, reason: "Explicitly allowed." };
  if (grant === "No" || grant == null) return { allowed: false, reason: `${role} is not allowed to run ${entity.name}.${operationName}.` };
  if (grant === "Conditional") return { allowed: false, reason: `Conditional authorization for ${entity.name}.${operationName} has no condition.` };
  if (typeof grant !== "object" || grant.value !== "Conditional") return { allowed: false, reason: `Invalid authorization definition for ${entity.name}.${operationName}.` };
  if (grant.rule) return conditionalRuleHolds(entity, grant.rule, record)
    ? { allowed: true, reason: `Authorization rule ${grant.rule} passed.` }
    : { allowed: false, reason: `Authorization rule ${grant.rule} did not pass.` };
  return { allowed: false, reason: `Authorization expressions are not executable yet for ${entity.name}.${operationName}.` };
}

/** Throws a 403 RuntimeError unless the decision allows it. */
export function assertAuthorized(entity: Entity, operationName: string, role: string, record?: Record<string, unknown>) {
  const decision = authorizationDecision(entity, operationName, role, record);
  if (!decision.allowed) throw forbidden(decision.reason);
  return decision;
}
