/**
 * One place the core is extended: an ordered list of contributions, each from a named owner (a
 * component's family id). The core asks the point, never a component, so a component that is
 * switched off has simply contributed nothing.
 */
export class ExtensionPoint<T> {
  readonly name: string;
  private readonly entries: { owner: string; contribution: T }[] = [];

  constructor(name: string) {
    this.name = name;
  }

  /** Adds a contribution, after those already registered. */
  register(owner: string, contribution: T): void {
    if (!owner) throw new Error(`${this.name}: a contribution needs its owner`);
    this.entries.push({ owner, contribution });
  }

  /** The contributions, in the order they were registered. */
  contributions(): readonly T[] {
    return this.entries.map((entry) => entry.contribution);
  }

  /** The owners that contributed, each once, in order. */
  owners(): readonly string[] {
    return [...new Set(this.entries.map((entry) => entry.owner))];
  }

  /** Removes every contribution of an owner (a component switched off while running). */
  removeOwner(owner: string): void {
    for (let i = this.entries.length - 1; i >= 0; i--) if (this.entries[i].owner === owner) this.entries.splice(i, 1);
  }
}
