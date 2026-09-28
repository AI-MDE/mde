import { conditionHolds } from "../repository/memory-repository.js";

function conditionalRuleHolds(entity, ruleName, record = {}) {
  const rule = entity.rules?.[ruleName];
  if (!rule?.when) return false;
  return Object.entries(rule.when).every(([field, condition]) => {
    if (condition === null || typeof condition !== "object") return record[field] === condition;
    const outcome = conditionHolds(record, field, condition);
    return outcome.supported && outcome.holds;
  });
}

/** Resolves the semantic Entity → Operation → Role authorization matrix. */
export function authorizationDecision(entity, operationName, role, record) {
  const byRole = entity.authorization?.[operationName];
  if (!byRole) return { allowed: true, reason: "No authorization policy is declared." };
  if (!role) return { allowed: false, reason: `A role is required for ${entity.name}.${operationName}.` };
  const grant = byRole[role];
  if (grant === "Yes") return { allowed: true, reason: "Explicitly allowed." };
  if (grant === "No" || grant == null) return { allowed: false, reason: `${role} is not allowed to run ${entity.name}.${operationName}.` };
  if (grant === "Conditional") return { allowed: false, reason: `Conditional authorization for ${entity.name}.${operationName} has no condition.` };
  if (grant?.value !== "Conditional") return { allowed: false, reason: `Invalid authorization definition for ${entity.name}.${operationName}.` };
  if (grant.rule) return conditionalRuleHolds(entity, grant.rule, record)
    ? { allowed: true, reason: `Authorization rule ${grant.rule} passed.` }
    : { allowed: false, reason: `Authorization rule ${grant.rule} did not pass.` };
  return { allowed: false, reason: `Authorization expressions are not executable yet for ${entity.name}.${operationName}.` };
}

export function assertAuthorized(entity, operationName, role, record) {
  const decision = authorizationDecision(entity, operationName, role, record);
  if (decision.allowed) return decision;
  const error = new Error(decision.reason);
  error.status = 403;
  throw error;
}

