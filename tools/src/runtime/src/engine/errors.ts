// The engine's refusals, each with the HTTP status it means. Anything thrown that is not a
// RuntimeError is a fault (a defect, or a broken model): the HTTP layer answers it with 500 and a
// generic message, and logs the details.

export class RuntimeError extends Error {
  status: number;
  violations: unknown[];
  constructor(status: number, message: string, violations: unknown[] = []) {
    super(message);
    this.name = "RuntimeError";
    this.status = status;
    this.violations = violations;
  }
}

/** The request or the data it carries is not acceptable (a missing required value, a broken rule). */
export const invalid = (message: string, violations: unknown[] = []) => new RuntimeError(400, message, violations);
/** The role may not do this. */
export const forbidden = (message: string) => new RuntimeError(403, message);
/** No such entity, record, operation target, or use case. */
export const notFound = (message: string) => new RuntimeError(404, message);
/** It conflicts with what is stored (an id in use, a record still referenced). */
export const conflict = (message: string) => new RuntimeError(409, message);
