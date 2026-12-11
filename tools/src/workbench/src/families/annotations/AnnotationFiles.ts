import fs from "node:fs";
import path from "node:path";

/** What the annotations component reads from the core: the project folder and its configured paths. */
export interface AnnotationSettings {
  readonly appConfigDir: string;
  /** A path the project's configuration sets (workbench.json's Application.specs), resolved; null when unset. */
  configuredPath(key: string): string | null;
}

/**
 * Where the annotations component keeps its records: the notes folder the project's `mde.json` names (`notes`; left out,
 * `<work>/notes`), the one folder the agent (the Method's bootstrap) and the running application read and write too, so
 * all three agree. In it: `annotations.jsonl` (on documents), `page-annotations.jsonl` (on pages), and the screenshots.
 * (workbench.json's Application.specs.notes, which only the Workbench knew, is no longer read: mde.json says it.)
 */
export class AnnotationFiles {
  readonly notesDir: string;
  readonly notesFile: string;
  readonly pageAnnotationsFile: string;
  readonly screenshotsDir: string;

  constructor(settings: AnnotationSettings) {
    this.notesDir = AnnotationFiles.notesDirOf(settings.appConfigDir);
    this.notesFile = path.join(this.notesDir, "annotations.jsonl");
    this.pageAnnotationsFile = path.join(this.notesDir, "page-annotations.jsonl");
    this.screenshotsDir = this.notesDir;
  }

  /** The notes folder of the project in `projectDir`, as its mde.json names it. */
  static notesDirOf(projectDir: string): string {
    let manifest: { notes?: string; work?: string } = {};
    try { manifest = JSON.parse(fs.readFileSync(path.join(projectDir, "mde.json"), "utf8")); } catch { /* none: the conventional folders */ }
    return path.resolve(projectDir, manifest.notes || path.join(manifest.work || "work", "notes"));
  }

  /** The files this component writes itself, which the live reload must not announce as changes. */
  written(): string[] {
    return [this.notesFile, this.pageAnnotationsFile];
  }
}
