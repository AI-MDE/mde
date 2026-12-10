# The document editor

**Decided 2026-12-09** (the user: "can you add CodeMirror for .md editing in workbench"). Built in tools 0.4.74.

## What it is

A Markdown file in the document panel is edited in **CodeMirror 6** (MIT): Markdown highlighting, line numbers,
undo and redo, find and replace (Ctrl+F), bracket matching, folding, line wrapping. Its look follows the Workbench's
theme (its CSS variables), light or dark.

- **Edit** opens it on the file as it is; **Save** writes it and shows the page; **Cancel** shows the page as it was.
- **Ctrl+S** (Cmd+S) saves and goes on editing. The page is drawn again when the editor is left (Cancel); drawn while
  hidden, its diagrams come out wrong.
- **Tab** indents; **Esc** then Tab leaves the editor, for the keyboard (CodeMirror's rule).
- Saving is unchanged: the file's version is sent, and a file changed since it was opened is refused, the text kept.

## How it is built

- **Vendored, like Mermaid and Cytoscape.** `scripts/vendor-codemirror.mjs` (`npm run vendor:codemirror`) bundles
  `src/workbench/vendor-src/codemirror.js` with esbuild into `public/workbench/vendor/codemirror/codemirror.js` (with
  CodeMirror's licence), kept in the repository. The packages (`codemirror`, `@codemirror/*`, `esbuild`) are
  development dependencies only: an installed Workbench needs none of them.
- **Loaded when first used.** `views/markdown-editor.js` imports the bundle the first time a file is edited.
- **Without the bundle** (not built yet, or it fails to load), the plain text box is used as before, with Ctrl+S too.
- **Tests** type into whichever editor is on screen (`test/browser/editor.js`).
