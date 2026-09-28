// Kept at this path for package.json's "./routes" export entry — the actual route composition
// now lives in src/server/dispatch.ts (one service per responsibility, one route module per
// group of related endpoints under src/services/ and src/routes/).
export { createDesignRoutes } from "./server/dispatch.ts";
