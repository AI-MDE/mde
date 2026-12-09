// The views turned on and the tools' arrangement (workbench.config.json's "views" and "tools",
// src/server/workbench-settings.ts), applied to the page: on every load (app.js), and by the
// Settings page when it saves, so neither needs a restart.
//
// A view that is off hides what opens it by one stylesheet of the selectors its family declares
// (each view's `links`, families.json), not by setting `hidden` on elements: other code shows and
// hides the same elements, and the stylesheet wins over all of it.
// A view turned off is also turned off in the view registry: opened anyway, it says so.
// The tools' arrangement in the page's blocks ("tools", the customizer) goes to ToolLayout, which
// PageSlots applies once the components' tools are in, and which is applied again here on a save.

import { getJson } from "./api-client.js";
import { ViewRegistry } from "./view-registry.js";
import { ToolLayout } from "../core/ui/ToolLayout.js";

const STYLE_ID = "navPreferencesStyle";

export class NavPreferences {
  // Reads the settings and applies them; a Workbench whose settings cannot be read shows everything.
  static async load() {
    try { NavPreferences.apply(await getJson("/api/workbench-settings")); }
    catch { /* every control shown, every view on */ }
  }

  // The settings this process runs with (/api/workbench-settings's `running.plugins`): read by the
  // components that apply one in the page, such as the diagram layout. Empty until loaded.
  static running = {};

  // `state`: /api/workbench-settings's answer ({ display, views, running }).
  static apply(state) {
    NavPreferences.running = state?.running?.plugins || {};
    const display = state?.display || { views: {}, tools: {} };
    ToolLayout.shared.update(display.tools || {}).apply(document);
    const offViews = (state?.views || []).filter((view) => display.views?.[view.key] === false);
    const selectors = offViews.map((view) => view.links).filter(Boolean);
    NavPreferences.writeStyle(selectors);
    ViewRegistry.shared?.turnOff(new Map(offViews.map((view) => [view.key, view.label])));
  }

  static writeStyle(selectors) {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = selectors.length ? `${selectors.join(",\n")} { display: none !important; }\n` : "";
  }
}
