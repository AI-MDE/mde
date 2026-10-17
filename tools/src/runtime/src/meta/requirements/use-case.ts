import type { SourceMap } from "../../../model-types.ts";
import fs from "node:fs";
import path from "node:path";
import { isUseCaseMarkdown, parseUseCaseMarkdown } from "./use-case-markdown.ts";

// Executable use cases are JSON with `steps`; a Markdown use case spec (the Method's form) is read
// for the Workbench's walkthrough and has no steps (see use-case-markdown.ts).
export function loadUseCases(directory) {
  const useCases = new Map() as SourceMap<import("../../../model-types.ts").UseCaseDefinition>;
  useCases.sourceFiles = new Map();
  if (!fs.existsSync(directory)) return useCases;
  const add = (name: string, artifact, file: string) => {
    if (useCases.has(name)) throw new Error(`Use case "${name}" is defined twice (${path.basename(useCases.sourceFiles.get(name)!)} and ${path.basename(file)})`);
    useCases.set(name, artifact);
    useCases.sourceFiles.set(name, file);
  };
  for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".md"))) {
    const full = path.join(directory, file), text = fs.readFileSync(full, "utf8");
    if (!isUseCaseMarkdown(text)) continue;
    const useCase = parseUseCaseMarkdown(text, full);
    add(useCase.name, useCase as unknown as import("../../../model-types.ts").UseCaseDefinition, full);
  }
  for (const file of fs.readdirSync(directory).filter(f => f.endsWith(".json"))) {
    const artifact = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
    if (artifact.type !== "use-case" || !artifact.name || !artifact.steps) throw new Error(`Invalid use-case artifact: ${file}`);
    add(artifact.name, artifact, path.join(directory, file));
  }
  return useCases;
}
