import path from "node:path";

/** What the annotations component reads from the core: the project folder and its configured paths. */
export interface AnnotationSettings {
  readonly appConfigDir: string;
  /** A path the project's configuration sets (workbench.json's Application.specs), resolved; null when unset. */
  configuredPath(key: string): string | null;
}

/**
 * Where the annotations component keeps its records: the notes file (configurable as
 * Application.specs.notes, by default work/notes/annotations.jsonl), the page annotations beside it,
 * and their screenshots (Application.specs.annotationScreenshots, by default work/notes/).
 */
export class AnnotationFiles {
  readonly notesFile: string;
  readonly pageAnnotationsFile: string;
  readonly screenshotsDir: string;

  constructor(settings: AnnotationSettings) {
    this.notesFile = settings.configuredPath("notes") ?? path.join(settings.appConfigDir, "work", "notes", "annotations.jsonl");
    this.pageAnnotationsFile = path.join(path.dirname(this.notesFile), "page-annotations.jsonl");
    this.screenshotsDir = settings.configuredPath("annotationScreenshots") ?? path.join(settings.appConfigDir, "work", "notes");
  }

  /** The files this component writes itself, which the live reload must not announce as changes. */
  written(): string[] {
    return [this.notesFile, this.pageAnnotationsFile];
  }
}
