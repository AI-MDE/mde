// Commands: how one part of the Workbench asks another to do something, without importing it.
// A component registers what it can do under an id ("annotations.openView"); anyone may run it by
// that id. Events (EventBus) say what happened, to whoever listens; a command asks for something,
// and exactly one component answers it.
//
// A command whose component is switched off is simply not registered: has() says so, and run()
// answers undefined, so a caller copes with its absence.
//
// A command, as a plain object:
//   { id, label?, run(args) }   run may return a value, or a promise of one
export class Commands {
  constructor() {
    /** @type {Map<string, { owner: string, command: { id: string, label?: string, run: Function } }>} */
    this.byId = new Map();
  }

  /** Registers `command` for `owner`; an id is registered once. */
  register(owner, command) {
    if (!owner) throw new Error("a command needs its owner");
    if (!command?.id || typeof command.run !== "function") throw new Error(`${owner}: a command needs an id and run()`);
    if (this.byId.has(command.id)) throw new Error(`command ${command.id} is already registered by ${this.byId.get(command.id).owner}`);
    this.byId.set(command.id, { owner, command });
  }

  has(id) { return this.byId.has(id); }

  /** Runs the command `id` with `args`; undefined when no component registered it. */
  async run(id, args = {}) {
    const entry = this.byId.get(id);
    if (!entry) return undefined;
    return entry.command.run(args);
  }

  /** The registered commands: [{ id, label, owner }]. */
  list() {
    return [...this.byId.values()].map(({ owner, command }) => ({ id: command.id, label: command.label || command.id, owner }));
  }

  /** Removes every command of an owner. */
  removeOwner(owner) {
    for (const [id, entry] of this.byId) if (entry.owner === owner) this.byId.delete(id);
  }
}
