// The navigation controls shown and the built-in views turned on (workbench.config.json's
// "navigation" and "views", src/server/workbench-settings.ts), applied to the page: on every load
// (app.js), and by the Settings page when it saves, so neither needs a restart.
//
// What is hidden is hidden by one stylesheet of the selectors the server names (each control's
// `selector`, each view's `links`), not by setting `hidden` on elements: other code shows and hides
// the same elements (the Work section, the notes count), and the stylesheet wins over all of it.
// A view turned off is also turned off in the view registry: opened anyway, it says so.

import { getJson } from "./api-client.js";
import { ViewRegistry } from "./view-registry.js";

const STYLE_ID = "navPreferencesStyle";

export class NavPreferences {
  // Reads the settings and applies them; a Workbench whose settings cannot be read shows everything.
  static async load() {
    try { NavPreferences.apply(await getJson("/api/workbench-settings")); }
    catch { /* every control shown, every view on */ }
  }

  // `state`: /api/workbench-settings's answer ({ display, navigation, views }).
  static apply(state) {
    const display = state?.display || { navigation: {}, views: {} };
    const hiddenControls = (state?.navigation || []).filter((control) => display.navigation[control.key] === false);
    const offViews = (state?.views || []).filter((view) => display.views[view.key] === false);
    const selectors = [...hiddenControls.map((control) => control.selector), ...offViews.map((view) => view.links)].filter(Boolean);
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
