// Entry point kept at this path for dev-watch.js (shared with wp, hardcodes `${pkgDir}/src/main.js`)
// and package.json's "exports" map — the actual startup logic now lives in
// src/server/main.ts (context assembly split into server/context.ts, route composition into
// server/dispatch.ts, per-responsibility services in services/*.ts).
import "./server/main.ts";
