import type { SaveRefusal } from "./types.ts";

/** Refuses a save that would leave a file a component owns invalid (an entity that no longer loads). */
export interface SaveValidator {
  /** True when this validator owns the file at `file` (absolute). */
  appliesTo(file: string): boolean;
  /** Why the content can't be saved, or null when it can. */
  validate(file: string, content: string): SaveRefusal | null;
}
