// Addresses: everything the Workbench can show has one, scheme:id#fragment (work/workbench
// enhancements.md, section 5.9). A bare path is a file. The view registry (view-registry.js)
// chooses a view by an address's scheme and id, so a new kind of page is a new scheme, not a new
// string comparison in the shell.
//
// The Workbench's existing location strings are read as addresses as they are, so URLs, history,
// saved tabs and links keep working unchanged:
//   "specs/x.md"                 file:specs/x.md
//   "__types__"                  view:types        (any "__name__")
//   "app"                        view:app
//   "__work-item__reviews__42__" work-item:reviews/42
//   "prototype/home"             prototype:home
//   "roles:", "entity:Employee"  roles:, entity:Employee (scheme:id)
// A scheme has at least two characters, so a Windows path ("C:/x") is a file.

export const Scheme = Object.freeze({
  File: "file",
  View: "view",
  WorkItem: "work-item",
  Prototype: "prototype",
});

const SCHEME_FORM = /^([a-z][a-z0-9-]+):([\s\S]*)$/;
const LEGACY_WORK_ITEM = /^__work-item__([a-z-]+)__(.+)__$/;
const LEGACY_VIEW = /^__([a-z][a-z-]*)__$/;

export class Address {
  constructor(scheme, id, fragment = "", raw = "") {
    this.scheme = scheme;
    this.id = id;
    this.fragment = fragment;
    // The string it was read from: what the existing view functions take.
    this.raw = raw;
  }

  // An address from a location string, or null for none (the home page).
  static parse(location) {
    const raw = String(location ?? "").trim();
    if (!raw) return null;
    const workItem = LEGACY_WORK_ITEM.exec(raw);
    if (workItem) return new Address(Scheme.WorkItem, `${workItem[1]}/${workItem[2]}`, "", raw);
    const view = LEGACY_VIEW.exec(raw);
    if (view) return new Address(Scheme.View, view[1], "", raw);
    if (raw === "app") return new Address(Scheme.View, "app", "", raw);
    if (raw.startsWith("prototype/")) return new Address(Scheme.Prototype, raw.slice("prototype/".length), "", raw);
    const schemed = SCHEME_FORM.exec(raw);
    if (schemed) {
      const [, scheme, rest] = schemed;
      const hash = rest.indexOf("#");
      return hash < 0 ? new Address(scheme, rest, "", raw) : new Address(scheme, rest.slice(0, hash), rest.slice(hash + 1), raw);
    }
    // A file keeps its whole path as its id: a "#" in a file location is left as it is today.
    return new Address(Scheme.File, raw, "", raw);
  }

  // Whether two locations name the same page (scheme and id; the fragment is a place on it).
  static same(a, b) {
    const left = a instanceof Address ? a : Address.parse(a);
    const right = b instanceof Address ? b : Address.parse(b);
    if (!left || !right) return !left && !right;
    return left.scheme === right.scheme && left.id === right.id;
  }

  toString() { return this.raw || (this.scheme === Scheme.File ? this.id : `${this.scheme}:${this.id}${this.fragment ? `#${this.fragment}` : ""}`); }
}
