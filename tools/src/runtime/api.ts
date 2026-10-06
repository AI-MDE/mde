// Runtime import boundary: the HTTP API. Code outside the runtime imports only from these
// top-level files (api.ts, engine.ts, store.ts, meta-model.ts), never runtime/src/*, so the
// runtime's internal layout can change without its callers knowing.
export { createRoutes, readBody, MAX_BODY_BYTES } from "./src/http/routes.ts";
