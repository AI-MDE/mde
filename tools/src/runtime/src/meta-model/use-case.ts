import type { SourceMap } from "../../model-types.ts";
import fs from "node:fs";
import path from "node:path";

export function loadUseCases(directory) {
  const useCases = new Map() as SourceMap<import("../../model-types.ts").UseCaseDefinition>;
  useCases.sourceFiles = new Map();
  if (!fs.existsSync(directory)) return useCases;
  for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".json"))) {
    const artifact = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
    if (artifact.type !== "use-case" || !artifact.name || !artifact.steps) throw new Error(`Invalid use-case artifact: ${file}`);
    useCases.set(artifact.name, artifact);
    useCases.sourceFiles.set(artifact.name, path.join(directory, file));
  }
  return useCases;
}
