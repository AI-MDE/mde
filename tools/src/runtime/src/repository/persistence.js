export const PERSISTENCE_MODES = new Set(["json", "postgres"]);

export function persistenceMode(environment = process.env) {
  const mode = String(environment.MDE_PERSISTENCE ?? "json").trim().toLowerCase();
  if (!PERSISTENCE_MODES.has(mode)) {
    throw new Error(`MDE_PERSISTENCE must be one of: ${[...PERSISTENCE_MODES].join(", ")}`);
  }
  return mode;
}

