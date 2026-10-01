export interface Disposable { dispose(): Promise<void>; }

// Pending builds are owned resources too: eviction waits for them and disposes the
// result. A replacement cannot start until the previous owner's cleanup finishes.
export class ResourceCache<T extends Disposable> {
  private entries = new Map<string, Promise<T>>();
  private retiring = new Map<string, Promise<void>>();
  private closing: Promise<void> | null = null;
  get size() { return this.entries.size; }
  async get(key: string, build: () => Promise<T>): Promise<T> {
    if (this.closing) await this.closing;
    if (this.retiring.has(key)) await this.retiring.get(key);
    const existing = this.entries.get(key);
    if (existing) return existing;
    const pending = Promise.resolve().then(build);
    this.entries.set(key, pending);
    try { return await pending; }
    catch (error) { if (this.entries.get(key) === pending) this.entries.delete(key); throw error; }
  }
  evict(key: string): Promise<void> {
    const previous = this.retiring.get(key);
    if (previous) return previous;
    const pending = this.entries.get(key);
    this.entries.delete(key);
    const retiring = (async () => {
      let value: T;
      try { value = await pending; } catch { return; } // failed initialization owns its cleanup
      await value?.dispose();
    })().finally(() => this.retiring.delete(key));
    this.retiring.set(key, retiring);
    return retiring;
  }
  close(): Promise<void> {
    if (this.closing) return this.closing;
    this.closing = (async () => {
      const results = await Promise.allSettled([...this.entries.keys()].map(key => this.evict(key)).concat([...this.retiring.values()]));
      const errors = results.filter(result => result.status === "rejected").map(result => result.reason);
      if (errors.length) throw new AggregateError(errors, "Project cleanup failed");
    })().finally(() => { this.closing = null; });
    return this.closing;
  }
}
