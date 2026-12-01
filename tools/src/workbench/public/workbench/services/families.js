// Which plugin families are on, from the server (/api/families: families.json with each family's
// state, from workbench.config.json's "families"). app.js loads it before any module, and the
// plugin loaders (services/plugins.js) skip the modules of a family that is off. It also marks
// <body data-families-off="review annotations"> so style.css hides that family's chrome in
// index.html (every element tagged data-family="<id>").
//
// When the answer cannot be read (an older server, a network error), every family is on: the
// Workbench behaves as it did before families could be switched.

import { getJson } from "./api-client.js";

export class ClientFamilies {
  constructor(families = []) {
    this.families = families;
    this.moduleFamily = new Map(families.flatMap((family) => family.client.map((modulePath) => [modulePath, family])));
  }

  static async load() {
    try {
      const answer = await getJson("/api/families");
      return new ClientFamilies(Array.isArray(answer?.families) ? answer.families : []);
    } catch (error) {
      console.warn("[workbench] families: could not read /api/families; every family is on", error);
      return new ClientFamilies();
    }
  }

  isOn(id) { return this.families.find((family) => family.id === id)?.on !== false; }

  // A module path relative to public/workbench/ ("views/review.js"), or a contract's "../views/review.js".
  isModuleOn(modulePath) {
    const family = this.moduleFamily.get(String(modulePath).replace(/^\.\.\//, ""));
    return !family || family.on !== false;
  }

  offIds() { return this.families.filter((family) => family.on === false).map((family) => family.id); }

  applyToBody() { document.body.dataset.familiesOff = this.offIds().join(" "); }
}
