// The Markdown editor of the document panel: CodeMirror (vendor/codemirror/codemirror.js, built by
// `npm run vendor:codemirror`), loaded the first time a Markdown file is edited. Without that file the document
// viewer keeps its plain text box: open() answers null.
let loading = null;
const load = () => (loading ??= import("../vendor/codemirror/codemirror.js").catch((error) => {
  console.warn("[workbench] CodeMirror is not available, editing in the plain text box:", error.message);
  return null;
}));

export class MarkdownEditor {
  /** The editor in `host` with `doc`, or null when CodeMirror can't be loaded. onSave: Ctrl+S. */
  static async open(host, { doc = "", onSave, onChange } = {}) {
    const cm = await load();
    if (!cm?.createMarkdownEditor) return null;
    host.replaceChildren();
    host.hidden = false;
    return new MarkdownEditor(host, cm.createMarkdownEditor(host, { doc, onSave, onChange }));
  }

  constructor(host, editor) { this.host = host; this.editor = editor; }

  get text() { return this.editor.text; }

  focus() { this.editor.focus(); }

  /** Gone: the editor destroyed, its place hidden and empty. */
  close() {
    this.editor.destroy();
    this.host.hidden = true;
    this.host.replaceChildren();
  }
}
