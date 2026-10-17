// The conditions a rule (or a conditional authorization) may test on a record's attribute. Part of
// the model's meaning, so it lives with the model loader; the engine evaluates them, and the
// Workbench's entity designer validates a rule's conditions against this list.
//
// A comparison (`less`, `atMost`, `greater`, `atLeast`) compares the attribute with a `value`, or
// with another attribute of the same record (`field`): `{ "condition": "less", "field": "startDate" }`.
// It holds only when both sides are present, so an optional end date compared with a start date says
// nothing until it is given. Numbers compare as numbers; anything else (ISO dates) as text.

const blank = (value: unknown) => value == null || value === "";
const list = (operand: unknown) => Array.isArray(operand) ? operand.map(String) : String(operand ?? "").split(",").map((value) => value.trim()).filter(Boolean);
const compare = (a: unknown, b: unknown) => {
  const x = Number(a), y = Number(b);
  if (Number.isFinite(x) && Number.isFinite(y)) return x - y;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
};
const comparison = (test: (order: number) => boolean) => (value: unknown, operand?: unknown) =>
  !blank(value) && !blank(operand) && test(compare(value, operand));

type Spec = { operand: boolean; holds: (value: unknown, operand?: unknown) => boolean; compares?: boolean };

export const RULE_CONDITIONS: Record<string, Spec> = {
  present: { operand: false, holds: (value) => !blank(value) },
  absent: { operand: false, holds: (value) => blank(value) },
  equals: { operand: true, holds: (value, operand) => String(value ?? "") === String(operand ?? "") },
  notEquals: { operand: true, holds: (value, operand) => String(value ?? "") !== String(operand ?? "") },
  in: { operand: true, holds: (value, operand) => list(operand).includes(String(value ?? "")) },
  notIn: { operand: true, holds: (value, operand) => !list(operand).includes(String(value ?? "")) },
  less: { operand: true, compares: true, holds: comparison((o) => o < 0) },
  atMost: { operand: true, compares: true, holds: comparison((o) => o <= 0) },
  greater: { operand: true, compares: true, holds: comparison((o) => o > 0) },
  atLeast: { operand: true, compares: true, holds: comparison((o) => o >= 0) },
};

type Condition = string | { condition?: string; value?: unknown; field?: string } | null | undefined;

/** Whether `condition` holds for `record[field]`; `supported: false` for a condition not in the list. */
export function conditionHolds(record: Record<string, unknown>, field: string, condition: Condition) {
  const [name, operand] = typeof condition === "string" ? [condition, undefined]
    : [condition?.condition, condition?.field !== undefined ? record[condition.field] : condition?.value];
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
