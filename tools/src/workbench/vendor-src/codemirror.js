// The Workbench's Markdown editor, CodeMirror 6 (MIT), bundled into one browser file by
// scripts/vendor-codemirror.mjs (npm run vendor:codemirror): public/workbench/vendor/codemirror/codemirror.js.
// The Workbench loads it the first time a Markdown file is edited (views/markdown-editor.js); without it the
// plain text box is used. Only what is exported here is in the bundle.
import { EditorView, basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";

// Its look follows the Workbench's theme (the CSS variables of style.css and themes/), light or dark.
const theme = EditorView.theme({
  "&": { minHeight: "60vh", fontSize: "13px", background: "var(--panel)", color: "var(--text)", border: "1px solid var(--border)", borderRadius: "10px" },
  "&.cm-focused": { outline: "2px solid var(--accent, #2457c5)", outlineOffset: "-1px" },
  ".cm-scroller": { fontFamily: '"Menlo", "Consolas", monospace', lineHeight: "1.6" },
  ".cm-content": { padding: "16px 0", caretColor: "var(--text)" },
  ".cm-gutters": { background: "var(--panel)", color: "var(--muted, #888)", border: "none", borderRadius: "10px 0 0 10px" },
  ".cm-activeLine, .cm-activeLineGutter": { background: "color-mix(in srgb, var(--accent, #2457c5) 7%, transparent)" },
});

/**
 * A Markdown editor in `parent`: { text, focus(), destroy() }.
 * onSave runs on Ctrl+S (Cmd+S); onChange after each change to the text.
 * Tab indents; Esc then Tab leaves the editor (CodeMirror's rule, for the keyboard).
 */
export function createMarkdownEditor(parent, { doc = "", onSave, onChange } = {}) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        keymap.of([{ key: "Mod-s", preventDefault: true, run: () => { onSave?.(); return true; } }, indentWithTab]),
        basicSetup,
        markdown({ base: markdownLanguage }),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "Markdown", spellcheck: "false" }),
        EditorView.updateListener.of((u) => { if (u.docChanged) onChange?.(); }),
        theme,
      ],
    }),
  });
  return {
    get text() { return view.state.doc.toString(); },
    focus() { view.focus(); },
    destroy() { view.destroy(); },
  };
}
