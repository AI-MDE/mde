// What a component may know of the open document: the facts the core read when it showed it. A
// component decides from these whether its tools apply (Live on an entity, Suggest on prose), and
// never reads the page or the server's answer itself. Frozen: one document's facts do not change;
// a new version is a new DocumentInfo.
export class DocumentInfo {
  /**
   * @param {{ path: string, title?: string, type?: string|null, name?: string|null, editable?: boolean, version?: string|null, prose?: boolean }} facts
   */
  constructor({ path, title = "", type = null, name = null, editable = false, version = null, prose = false }) {
    /** The file's path in the project ("specs/model/entities/Order.md"). */
    this.path = path;
    /** The title shown. */
    this.title = title || path;
    /** The artifact type the Method gives it ("entity", "use-case"), or null. */
    this.type = type;
    /** The artifact's name ("Order"), or null. */
    this.name = name;
    /** Whether the core's editor can edit it (a markdown file). */
    this.editable = editable;
    /** The file's version as the server read it: a changed file is a new version. */
    this.version = version;
    /** Whether the page shows text one could suggest edits to (paragraphs, list items, cells). */
    this.prose = prose;
    Object.freeze(this);
  }

  /**
   * From GET /api/file's answer for `path`; `page` is what the core saw once it rendered it.
   * @param {{ prose?: boolean }} [page]
   */
  static fromServer(path, data, { prose = false } = {}) {
    return new DocumentInfo({
      path: data?.path || path,
      title: data?.title || "",
      type: data?.artifactType || null,
      name: data?.artifactName || null,
      editable: data?.mode === "markdown",
      version: data?.version ?? null,
      prose,
    });
  }

  /** Whether a rendered page shows prose: the core's one rule for `prose`. */
  static hasProse(root) {
    return !!root?.querySelector("p, li, td");
  }

  /** This document with some facts changed (a saved file: a new version). */
  with(changes) {
    return new DocumentInfo({ ...this, ...changes });
  }

  /** Whether `other` is this document as it is now: same file, same version. */
  sameAs(other) {
    return !!other && other.path === this.path && other.version === this.version;
  }
}
