import { ConceptScanner, type ConceptEntry } from "./ConceptScanner.ts";
export interface ConceptIndex { scan(types?: readonly string[]): Map<string, ConceptEntry[]>; }
// Watch events and editor writes invalidate the shared project snapshot. The TTL
// covers filesystems where recursive watch is unavailable or an event was lost.
export class ProjectIndex extends ConceptScanner {
  private snapshot: Map<string, ConceptEntry[]> | null = null;
  private scannedAt = 0;
  invalidate() { this.snapshot = null; }
  override scan(types?: readonly string[]) {
    if (!this.snapshot || Date.now() - this.scannedAt > 1000) {
      this.snapshot = super.scan();
      this.scannedAt = Date.now();
    }
    return types ? new Map([...this.snapshot].filter(([type]) => types.includes(type))) : this.snapshot;
  }
}
