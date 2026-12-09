import type { RenderedDocument } from "./types.ts";

/**
 * Adds to a rendered document what a component knows about it: the Method's documents render a
 * Goal's summary, a workstatus block or the Evidence Package's state, which the core knows nothing
 * of. Enhancers run in the order they were registered, each on the previous one's result.
 */
export interface DocumentEnhancer {
  /** True when this enhancer has something to add to the document at `path` (project-relative). */
  appliesTo(path: string): boolean;
  /** The document with this component's additions. */
  enhance(document: RenderedDocument): RenderedDocument;
}
