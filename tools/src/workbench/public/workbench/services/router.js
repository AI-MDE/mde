// Shared "current view" accessor — a thin indirection over app.js's own `currentPath`
// variable (a hand-rolled router's current-route value, read/written from nearly every view:
// tree navigation, browser-history sync, and every load*View/loadFile function). app.js still
// owns the actual variable (rewriting its ~69 existing call sites to go through this module
// isn't worth the regression risk this session) — it calls bindRouter() once at startup with
// get/set closures over that variable, and every OTHER module (entity-views, use-case runner,
// …) reads/writes currentPath exclusively through getCurrentPath()/setCurrentPath() below,
// never touching app.js's variable directly. That's the explicit contract this module exists
// to provide, even though the storage itself hasn't moved.
let getImpl = () => null;
let setImpl = () => {};

export function bindRouter({ get, set }) {
  getImpl = get;
  setImpl = set;
}

export function getCurrentPath() {
  return getImpl();
}

export function setCurrentPath(path) {
  setImpl(path);
}
