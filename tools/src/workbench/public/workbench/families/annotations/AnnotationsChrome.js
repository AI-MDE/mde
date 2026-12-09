// The annotations family's chrome: what it inserts into the Workbench's named blocks (core/ui/Slot.js).
// The ids are the ones annotations.js and the browser tests use; index.html no longer holds them.
//   tree-tools        the count of notes, which opens the Annotations view
//   document-tools    Annotate, Suggest, and Suggest's Cancel, at 10: after Live, before Edit
//   details-sections  this page's annotations: the editor and the list (before review's section)
// The stylesheet beside it (annotations.css) holds every annotations style.
import { PageSlots } from "../../core/ui/PageSlots.js";
import { Slot } from "../../core/ui/Slot.js";

const FAMILY = "annotations";

export class AnnotationsChrome {
  static STYLESHEET = "/families/annotations/annotations.css";

  static COUNT = `
    <button id="annotationCountBtn" disabled class="annotation-tree-count" type="button" data-testid="annotation-count" title="Show all annotations" data-annotations-ui>0 notes</button>`;

  static TOOLBAR = `
    <button id="annotationMode" class="doc-toolbar-icon-btn annotation-bar-btn" type="button" data-testid="annotation-mode" title="Annotate: click part of the page, or select text to mark it up" data-annotations-ui><img class="annotate-icon" src="/icons/annotate.png" alt="" width="28" height="28"><span class="annotation-mode-label">Annotate</span></button>
    <button id="suggestMode" class="doc-toolbar-icon-btn suggest-btn" type="button" data-testid="suggest-mode" title="Suggest edits: change the text in place; your edits become markup, and the file is not changed" data-annotations-ui hidden>✍ Suggest</button>
    <button id="suggestCancel" class="doc-toolbar-icon-btn suggest-btn" type="button" data-testid="suggest-cancel" title="Discard these edits" data-annotations-ui hidden>Cancel</button>`;

  static PAGE_SECTION = `
    <section id="details-page-annotations-section" class="details-plugin-section" data-annotations-ui>
      <h3>Annotations on this page</h3>
      <div id="annotationSavedTo" class="annotation-saved-to" data-testid="annotation-saved-to" hidden></div>
      <div id="annotationEditor" class="annotation-editor" data-testid="annotation-editor" hidden>
        <div id="annotationTargetMeta" class="annotation-target-meta"></div>
        <!-- Text markup (annotation-core.mjs describeTextSelection): shown when the annotation is on
             selected text; the file is never changed, the page only shows the markup. -->
        <div id="annotationMarkup" class="annotation-markup" data-testid="annotation-markup" hidden>
          <div class="annotation-markup-kinds" role="radiogroup" aria-label="Suggested change">
            <label><input type="radio" name="annotationMarkupKind" value="replace" checked> Replace</label>
            <label><input type="radio" name="annotationMarkupKind" value="delete"> Delete</label>
            <label><input type="radio" name="annotationMarkupKind" value="insert"> Insert after</label>
            <label><input type="radio" name="annotationMarkupKind" value="comment"> Comment</label>
          </div>
          <textarea id="annotationMarkupText" data-testid="annotation-markup-text" rows="2" placeholder="New text"></textarea>
        </div>
        <textarea id="annotationNote" data-testid="annotation-note" rows="3" placeholder="Reviewer note..."></textarea>
        <div id="annotationScreenshotPreview" class="annotation-screenshot-preview" hidden>
          <img id="annotationScreenshotImg" alt="Captured screenshot">
          <button id="annotationScreenshotRemove" type="button" class="annotation-screenshot-remove" title="Remove screenshot" aria-label="Remove screenshot">×</button>
        </div>
        <div class="annotation-editor-actions">
          <button id="annotationScreenshot" type="button" data-testid="annotation-screenshot" title="Attach a screenshot">📷 Screenshot</button>
          <button id="annotationSave" type="button" data-testid="annotation-save">Save</button>
          <button id="annotationCancel" type="button">Cancel</button>
          <button id="annotationDelete" type="button" class="annotation-delete-action" disabled>Delete</button>
          <button id="annotationDone" type="button" class="annotation-close-action" disabled>Close</button>
        </div>
      </div>
      <ul id="detailsPageAnnotationList" class="annotation-list"></ul>
      <p id="annotationActiveNote" class="annotation-active-note"></p>
    </section>`;

  /** @param {import("../../core/extensions/ClientExtensions.js").ClientExtensions} extensions */
  static contributeTo(extensions) {
    extensions.styles.register(FAMILY, AnnotationsChrome.STYLESHEET);
    extensions.slots.register(FAMILY, { id: "annotations-count", label: "Annotations count", slot: Slot.TreeTools, order: 10, render: () => AnnotationsChrome.#build(AnnotationsChrome.COUNT) });
    extensions.slots.register(FAMILY, { id: "annotations-toolbar", label: "Annotate and Suggest", slot: Slot.DocumentTools, order: 10, render: () => AnnotationsChrome.#build(AnnotationsChrome.TOOLBAR) });
    extensions.slots.register(FAMILY, { id: "annotations-page", label: "Page annotations", slot: Slot.DetailsSections, order: 10, render: () => AnnotationsChrome.#build(AnnotationsChrome.PAGE_SECTION) });
  }

  static #build(html) { return PageSlots.elementsFrom(document, html); }
}
