// The conditions a rule (or a conditional authorization) may test on a record's attribute. Part of
// the model's meaning, so it lives with the model loader; the engine evaluates them, and the
// Workbench's entity designer validates a rule's conditions against this list.

const blank = (value: unknown) => value == null || value === "";
const list = (operand: unknown) => Array.isArray(operand) ? operand.map(String) : String(operand ?? "").split(",").map((value) => value.trim()).filter(Boolean);

export const RULE_CONDITIONS: Record<string, { operand: boolean; holds: (value: unknown, operand?: unknown) => boolean }> = {
  present: { operand: false, holds: (value) => !blank(value) },
  absent: { operand: false, holds: (value) => blank(value) },
  equals: { operand: true, holds: (value, operand) => String(value ?? "") === String(operand ?? "") },
  notEquals: { operand: true, holds: (value, operand) => String(value ?? "") !== String(operand ?? "") },
  in: { operand: true, holds: (value, operand) => list(operand).includes(String(value ?? "")) },
  notIn: { operand: true, holds: (value, operand) => !list(operand).includes(String(value ?? "")) },
};

type Condition = string | { condition?: string; value?: unknown } | null | undefined;

/** Whether `condition` holds for `record[field]`; `supported: false` for a condition not in the list. */
export function conditionHolds(record: Record<string, unknown>, field: string, condition: Condition) {
  const [name, operand] = typeof condition === "string" ? [condition, undefined] : [condition?.condition, condition?.value];
  const spec = name ? RULE_CONDITIONS[name] : undefined;
  if (!spec) return { supported: false as const, name };
  return { supported: true as const, name, holds: spec.holds(record[field], operand) };
}

/**
 * Whether every field of a rule's `when` holds for the record: a plain value must equal the field
 * exactly; an object is a named condition. An unsupported condition is an error in the model,
 * reported with `where` (the entity and rule) so it can be found.
 */
export function whenHolds(when: Record<string, Condition>, record: Record<string, unknown>, where: string): boolean {
  return Object.entries(when).every(([field, condition]) => {
    if (condition === null || typeof condition !== "object") return record[field] === condition;
    const outcome = conditionHolds(record, field, condition);
    if (!outcome.supported) throw new Error(`Unsupported rule condition: ${where}.${field} ${outcome.name}`);
    return outcome.holds;
  });
}
