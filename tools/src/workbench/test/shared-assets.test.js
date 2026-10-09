import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { serveSharedAsset } from "../src/services/Files.ts";
import { workbenchRoot } from "../../paths.mjs";

const publicDirectory = path.join(workbenchRoot, "public", "workbench");
const get = (pathname, method = "GET") => {
  const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  const served = serveSharedAsset(publicDirectory, { method }, res, new URL(`http://x${pathname}`));
  return { served, res };
};

test("the Workbench's stylesheets are served with no project resolved", () => {
  const { served, res } = get("/style.css");
  assert.equal(served, true);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["content-type"], "text/css; charset=utf-8");
  assert.ok(res.body.length > 0);
  assert.equal(get("/workbench/themes/okf.css").served, true, "under /workbench/ too");
});

test("pages, missing files and paths outside the public folder are left to the project's routes", () => {
  assert.equal(get("/index.html").served, false);
  assert.equal(get("/").served, false);
  assert.equal(get("/no-such.css").served, false);
  assert.equal(get("/..%2F..%2Fpackage.json").served, false);
  assert.equal(get("/style.css", "POST").served, false);
});
