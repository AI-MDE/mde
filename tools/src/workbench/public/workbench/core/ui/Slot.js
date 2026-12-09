// The Workbench's named blocks: the places in the page where tools and panels go. index.html
// declares each block once, <div class="slot" data-slot="document-tools">; the core's own tools are
// written inside it, and a component inserts its own (an icon, a count, a section) through a slot
// contribution (PageSlots.js). The shell's markup never names a component.
//
// Inside a block, everything has a position (data-slot-order, lower first; 100 when not given): the
// core's tools in index.html, a component's in its contribution. A block is display: contents, so
// its tools sit in the surrounding layout (the toolbar's row) as if written there.
export const Slot = Object.freeze({
  /** The document tools: every tool for the open document (Live, Annotate, Suggest, Edit, Contents, Stacked pages). */
  DocumentTools: "document-tools",
  /** The tree tools: above the tree filter (a count, a shortcut). */
  TreeTools: "tree-tools",
  /** The Details sections: sections about the page in the Details tab, under the file's information. */
  DetailsSections: "details-sections",
  /** The title tools: beside the Workbench's title (the project switcher). */
  TitleTools: "title-tools",
  /** The header tools: the header, right of the title (the review picker, search, the current user). */
  HeaderTools: "header-tools",
  /** The footer tools: the left panel's footer (the theme). */
  FooterTools: "footer-tools",
  /** The panel sections: sections about the project at the end of the right panel's Details tab (changed files). */
  PanelSections: "panel-sections",
});

// What each block is, as the customizer shows it (Settings → Tools, Customize mode).
export const SlotInfo = Object.freeze({
  [Slot.DocumentTools]: Object.freeze({ label: "Document tools", help: "The tools for the open document, in the document's toolbar." }),
  [Slot.TreeTools]: Object.freeze({ label: "Tree tools", help: "Above the tree's filter, in the left panel." }),
  [Slot.DetailsSections]: Object.freeze({ label: "Details sections", help: "Sections about the page in the right panel's Details tab, under the file's information." }),
  [Slot.TitleTools]: Object.freeze({ label: "Title tools", help: "Beside the Workbench's title." }),
  [Slot.HeaderTools]: Object.freeze({ label: "Header tools", help: "In the header, right of the title." }),
  [Slot.FooterTools]: Object.freeze({ label: "Footer tools", help: "In the left panel's footer." }),
  [Slot.PanelSections]: Object.freeze({ label: "Panel sections", help: "Sections about the project at the end of the right panel's Details tab." }),
});

// A tool's position in its block when none is given (lower first): markup written in index.html
// inside a block without data-slot-order counts as this.
export const DEFAULT_SLOT_ORDER = 100;
