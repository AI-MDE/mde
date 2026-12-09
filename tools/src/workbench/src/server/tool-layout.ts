// The Workbench customizer's model, server side: how the tools in the page's named blocks are
// arranged for this Workbench (every project it serves). Saved in workbench.config.json's "tools",
// keeping only what differs from each tool's own place:
//
//   "tools": {
//     "document-tools": {                      // a block (public/workbench/core/ui/Slot.js)
//       "core.contents": { "order": 5 },       // a tool, by its id: placed at 5 instead of its own
//       "entity-data-live": { "hidden": true } // not shown
//     }
//   }
//
// The tools themselves are the client's (the core's written in index.html, the components'
// registered as slot contributions); the client applies this (public/workbench/core/ui/ToolLayout.js)
// on every page load and when Settings saves it. The server checks the shape only: a tool of a
// family that is off keeps its arrangement for when the family is on again.

/** The page's named blocks, as public/workbench/core/ui/Slot.js names them. */
export const ToolBlock = Object.freeze({
  DocumentTools: "document-tools",
  TreeTools: "tree-tools",
  DetailsSections: "details-sections",
  TitleTools: "title-tools",
  HeaderTools: "header-tools",
  FooterTools: "footer-tools",
  PanelSections: "panel-sections",
} as const);
export type ToolBlock = typeof ToolBlock[keyof typeof ToolBlock];

/** One tool's arrangement: shown or not, and its position in its block (lower first). */
export interface ToolPlacement { hidden?: true; order?: number; }
export type ToolArrangement = Partial<Record<ToolBlock, Record<string, ToolPlacement>>>;

export class ToolLayoutSettings {
  static readonly MAX_ORDER = 10000;

  /**
   * The older "navigation" key (0.4.27–0.4.43): controls the core hid by its own selectors, each
   * now a tool of a block (specs/design/workbench/settings.md). Read as hidden tools; the next save
   * writes them as "tools" and drops the key.
   */
  static readonly LEGACY_NAVIGATION: Readonly<Record<string, readonly [ToolBlock, string]>> = Object.freeze({
    projectSwitcher: [ToolBlock.TitleTools, "core.project-switcher"],
    reviewPicker: [ToolBlock.HeaderTools, "review-picker"],
    search: [ToolBlock.HeaderTools, "core.search"],
    currentUser: [ToolBlock.HeaderTools, "core.current-user"],
    theme: [ToolBlock.FooterTools, "core.theme"],
    changedFilesList: [ToolBlock.PanelSections, "core.changed-files"],
  });

  /** The file's arrangement: its "tools", with what its older "navigation" hid added as hidden tools. */
  static fromConfig(raw: { tools?: unknown; navigation?: unknown } | null | undefined): ToolArrangement {
    const arrangement = ToolLayoutSettings.fromFile(raw?.tools);
    const legacy = raw?.navigation;
    if (!ToolLayoutSettings.isObject(legacy)) return arrangement;
    for (const [key, value] of Object.entries(legacy)) {
      const place = ToolLayoutSettings.LEGACY_NAVIGATION[key];
      if (value !== false || !place) continue;
      const [block, id] = place;
      const tools = arrangement[block] || (arrangement[block] = {});
      tools[id] = { ...(tools[id] || {}), hidden: true };
    }
    return arrangement;
  }
  private static readonly TOOL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

  /** What the file says, cleaned: unknown blocks, bad ids and default values dropped. Never throws. */
  static fromFile(raw: unknown): ToolArrangement {
    if (!ToolLayoutSettings.isObject(raw)) return {};
    const blocks = new Set<string>(Object.values(ToolBlock));
    const out: ToolArrangement = {};
    for (const [block, tools] of Object.entries(raw)) {
      if (!blocks.has(block) || !ToolLayoutSettings.isObject(tools)) continue;
      const kept: Record<string, ToolPlacement> = {};
      for (const [id, placement] of Object.entries(tools)) {
        if (!ToolLayoutSettings.TOOL_ID.test(id) || !ToolLayoutSettings.isObject(placement)) continue;
        const clean = ToolLayoutSettings.placementOf(placement);
        if (clean) kept[id] = clean;
      }
      if (Object.keys(kept).length) out[block as ToolBlock] = kept;
    }
    return out;
  }

  /** A change sent by the Settings page: refused (an Error with status 400) unless every part is valid. */
  static check(given: unknown): ToolArrangement {
    const bad = (message: string) => Object.assign(new Error(message), { status: 400 });
    if (!ToolLayoutSettings.isObject(given)) throw bad("Send the tools as { <block>: { <tool id>: { hidden?, order? } } }.");
    const blocks = new Set<string>(Object.values(ToolBlock));
    for (const [block, tools] of Object.entries(given)) {
      if (!blocks.has(block)) throw bad(`Not a block of the page: ${block}`);
      if (!ToolLayoutSettings.isObject(tools)) throw bad(`The block ${block} is { <tool id>: { hidden?, order? } }.`);
      for (const [id, placement] of Object.entries(tools)) {
        if (!ToolLayoutSettings.TOOL_ID.test(id)) throw bad(`Not a tool id: ${JSON.stringify(id)}`);
        if (!ToolLayoutSettings.isObject(placement)) throw bad(`The tool ${id} is { hidden?, order? }.`);
        for (const [key, value] of Object.entries(placement)) {
          if (key === "hidden" && typeof value === "boolean") continue;
          if (key === "order" && Number.isInteger(value) && (value as number) >= 0 && (value as number) <= ToolLayoutSettings.MAX_ORDER) continue;
          throw bad(`The tool ${id}: ${key} is ${key === "order" ? `a whole number from 0 to ${ToolLayoutSettings.MAX_ORDER}` : key === "hidden" ? "true or false" : "not a setting"}, not ${JSON.stringify(value)}.`);
        }
      }
    }
    return ToolLayoutSettings.fromFile(given);
  }

  /** The file's "tools" after a save: the arrangement, or undefined (no key) when nothing differs. */
  static forFile(arrangement: ToolArrangement): ToolArrangement | undefined {
    return Object.keys(arrangement).length ? arrangement : undefined;
  }

  private static placementOf(placement: Record<string, unknown>): ToolPlacement | null {
    const clean: ToolPlacement = {};
    if (placement.hidden === true) clean.hidden = true;
    const order = placement.order;
    if (Number.isInteger(order) && (order as number) >= 0 && (order as number) <= ToolLayoutSettings.MAX_ORDER) clean.order = order as number;
    return Object.keys(clean).length ? clean : null;
  }

  private static isObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
}
