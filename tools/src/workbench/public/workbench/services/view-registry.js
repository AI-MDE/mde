// The view registry (work/workbench enhancements.md, section 5.9): which view shows an address.
// A family registers its views when it loads (shell-modules.js for the core, plugins.js for the
// plugins), and the shell opens an address through the registry instead of naming views:
// reloadCurrentView, the left panel's shortcuts and loadFile all ask it. A family that is off
// registers nothing, so its addresses fall to the file view.
//
// A view: { id, scheme, ids?, priority?, fallback?, and either mount or open }.
//   scheme    the address scheme it shows (address.js's Scheme, or a scheme of its own: "roles").
//   ids       for a scheme shared by several views ("view"), the ids it shows; absent, every id.
//   priority  the higher wins when two match (default 0).
//   fallback  shows any address no other view matches (the file view); at most one.
//   mount     the view contract (services/view-host.js): mount(host, context) returns a handle;
//             the registry's host (attachHost) shows it. The form every view moves to.
//   open      a view that still draws by itself: open(address, options), options carrying
//             historyMode, as the view functions took before the contract.
//   load      a view declared without its module: load() imports the module (a dynamic import),
//             whose VIEWS holds the view with this id. It is loaded the first time it is opened,
//             once; a view nobody opens costs nothing (section 5.9). The declaration's scheme and
//             ids are what addresses resolve against, before and after loading.
//
// ViewRegistry.shared is the Workbench's one registry (app.js creates it), for a view module that
// opens views by name without being handed the registry (concepts-view.js's loadTypesView).

import { Address } from "./address.js";

// What a view turned off in Settings shows instead of itself.
class TurnedOffView {
  constructor(id, label) {
    this.id = id;
    this.title = label || id;
  }

  mount(host) {
    const note = document.createElement("p");
    note.className = "empty-state";
    note.append(`The ${this.title} view is turned off. Turn it on again in `);
    const link = document.createElement("a");
    link.href = "#";
    link.textContent = "Settings";
    link.addEventListener("click", (event) => { event.preventDefault(); ViewRegistry.shared?.open("__settings__"); });
    note.append(link, ".");
    host.replaceChildren(note);
    return { title: this.title };
  }
}

export class ViewRegistry {
  static shared = null;

  constructor() {
    this.views = [];
    this.fallbackView = null;
    this.host = null;
    // Each lazy view's loading, by id: started on first open, then reused.
    this.loading = new Map();
    // Views turned off in Settings (services/nav-preferences.js): id → label.
    this.turnedOff = new Map();
  }

  // Turns these views off (id → label), every other one on. Opened anyway (a bookmark, a link),
  // a view turned off says so instead of drawing.
  turnOff(labels) { this.turnedOff = new Map(labels); return this; }

  isTurnedOff(id) { return this.turnedOff.has(id); }

  // The Workbench's registry: created once by app.js.
  static createShared() {
    ViewRegistry.shared = new ViewRegistry();
    return ViewRegistry.shared;
  }

  // The ViewHost that shows views with mount(); set once the document viewer has loaded.
  attachHost(host) { this.host = host; return this; }

  register(view) {
    if (!view?.id || !["open", "mount", "load"].some((key) => typeof view[key] === "function")) {
      throw new Error("A view needs an id and mount(host, context), open(address, options) or load()");
    }
    if (this.views.some((existing) => existing.id === view.id)) throw new Error(`The view "${view.id}" is registered twice`);
    if (view.fallback) {
      if (this.fallbackView) throw new Error(`Two fallback views: "${this.fallbackView.id}" and "${view.id}"`);
      this.fallbackView = view;
    }
    // Kept as given (a class instance keeps its methods); a missing priority counts as 0.
    this.views.push(view);
    return this;
  }

  // The view registered for this address's scheme (and id), not the fallback; null when none is.
  find(location) {
    const address = location instanceof Address ? location : Address.parse(location);
    if (!address) return null;
    let best = null;
    for (const view of this.views) {
      if (view.fallback || view.scheme !== address.scheme) continue;
      if (view.ids && !view.ids.includes(address.id)) continue;
      if (!best || (view.priority ?? 0) > (best.priority ?? 0)) best = view;
    }
    return best;
  }

  // The view that shows this address: the one registered for it, else the fallback.
  resolve(location) { return this.find(location) ?? this.fallbackView; }

  // Shows the address; false when no view shows it (no address, or no fallback registered yet).
  async open(location, options = {}) {
    const address = location instanceof Address ? location : Address.parse(location);
    const view = address && this.resolve(address);
    if (!view) return false;
    await this.show(view, address, options);
    return true;
  }

  // Shows one view: loaded first when it is declared lazily; through the host when it mounts, by
  // itself when it opens.
  async show(declared, address, options = {}) {
    if (this.isTurnedOff(declared.id) && this.host) {
      await this.host.show(new TurnedOffView(declared.id, this.turnedOff.get(declared.id)), address, options);
      return;
    }
    const view = typeof declared.load === "function" ? await this.loaded(declared) : declared;
    if (typeof view.mount === "function") {
      if (!this.host) throw new Error(`The view "${view.id}" mounts, but no view host is attached`);
      await this.host.show(view, address, options);
    } else {
      await view.open(address, options);
    }
  }

  // Whether a lazily declared view's module has been loaded (or is loading).
  isLoaded(id) { return this.loading.has(id); }

  // A lazily declared view's real view: its module's VIEWS entry with the same id. Loaded once; a
  // failed load is forgotten, so the next open tries again.
  loaded(declared) {
    if (!this.loading.has(declared.id)) {
      const loading = Promise.resolve(declared.load()).then((mod) => {
        const view = (mod?.VIEWS || []).find((candidate) => candidate.id === declared.id);
        if (!view) throw new Error(`The module for the view "${declared.id}" has no view of that id in its VIEWS`);
        return view;
      });
      loading.catch(() => this.loading.delete(declared.id));
      this.loading.set(declared.id, loading);
    }
    return this.loading.get(declared.id);
  }
}
