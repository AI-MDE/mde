// The engine's refusals, each with the HTTP status it means and its fixed code (the standard-errors
// Feature: invalid input 400, unauthenticated 401, forbidden 403, not found 404, conflict and
// duplicate 409, business rule 422 naming the rule). Anything thrown that is not a RuntimeError is
// a fault (a defect, or a broken model): the HTTP layer answers it with 500 and a generic message,
// and logs the details.

const CODES: Record<number, string> = { 400: "invalid-input", 401: "unauthenticated", 403: "forbidden", 404: "not-found", 409: "conflict", 413: "invalid-input", 422: "business-rule" };

export class RuntimeError extends Error {
  status: number;
  violations: unknown[];
  code: string;
  rule?: string;
  constructor(status: number, message: string, violations: unknown[] = [], { code, rule }: { code?: string; rule?: string } = {}) {
    super(message);
    this.name = "RuntimeError";
    this.status = status;
    this.violations = violations;
    this.code = code ?? CODES[status] ?? "refused";
    if (rule) this.rule = rule;
  }
}

/** The request or the data it carries is not acceptable (a missing required value, an unknown attribute). */
export const invalid = (message: string, violations: unknown[] = []) => new RuntimeError(400, message, violations);
/** The role may not do this. */
export const forbidden = (message: string) => new RuntimeError(403, message);
/** No such entity, record, operation target, or use case. */
export const notFound = (message: string) => new RuntimeError(404, message);
/** It conflicts with what is stored (an id in use, a record still referenced, a stale version). */
export const conflict = (message: string) => new RuntimeError(409, message);
/** A value that must be unique is already in use. */
export const duplicate = (message: string, rule?: string) => new RuntimeError(409, message, [], { code: "duplicate", rule });
/** A business rule refuses the change: the refusal its operation's design gives, naming the rule. */
export const ruleBroken = (rule: string, message: string, refusal: { status?: number; code?: string } = {}) =>
  new RuntimeError(refusal.status ?? 422, message, [], { code: refusal.code ?? "business-rule", rule });
