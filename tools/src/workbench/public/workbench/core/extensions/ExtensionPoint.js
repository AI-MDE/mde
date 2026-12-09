// One place the Workbench client is extended: an ordered list of contributions, each from a named
// owner (a component's family id). The shell asks the point, never a component, so a component
// that is switched off has simply contributed nothing (specs/architecture/workbench.md).
export class ExtensionPoint {
  /** @param {string} name */
  constructor(name) {
    this.name = name;
    /** @type {{ owner: string, contribution: any }[]} */
    this.entries = [];
  }

  /** Adds a contribution, after those already registered. */
  register(owner, contribution) {
    if (!owner) throw new Error(`${this.name}: a contribution needs its owner`);
    this.entries.push({ owner, contribution });
  }

  /** The contributions, in the order they were registered. */
  contributions() {
    return this.entries.map((entry) => entry.contribution);
  }

  /** The owners that contributed, each once, in order. */
  owners() {
    return [...new Set(this.entries.map((entry) => entry.owner))];
  }

  /** Removes every contribution of an owner. */
  removeOwner(owner) {
    this.entries = this.entries.filter((entry) => entry.owner !== owner);
  }
}
