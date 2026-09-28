// Runtime import boundary — "api" category. Mirrors the old @mdex/runtime package's "./api"
// export (framework/runtime/package.json), from back when runtime was a separate installable
// package workbench depended on via file:. Now that runtime lives inside this same package
// (mde/tools/src/runtime/), nothing outside runtime/ should import a runtime/src/* path
// directly — only from these category files at runtime's own top level — so runtime's internal
// layout can still change without every workbench call site needing to know its file structure.
export { createRoutes } from "./src/api/routes.js";
