import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestApp } from "./support/test-server.js";
import { buildContext } from "../src/server/context.ts";

const root = path.resolve(process.cwd());

async function withFixture(mode, callback) {
  const app = makeTestApp({ withGit: false });
  const previousMode = process.env.MDE_WORKBENCH_MODE;
  const previousCounter = process.env.MDE_STARTUP_COUNTER_FILE;
  const previousPersistence = process.env.MDE_PERSISTENCE;
  process.env.MDE_PERSISTENCE = "json";
  process.env.MDE_STARTUP_COUNTER_FILE = path.join(app.appDir, `.server-version-${mode}`);
  try {
    const context = await buildContext({ app: path.join(app.appDir, "mde.json"), mode }, root);
    return await callback(context, app);
  } finally {
    if (previousMode === undefined) delete process.env.MDE_WORKBENCH_MODE; else process.env.MDE_WORKBENCH_MODE = previousMode;
    if (previousCounter === undefined) delete process.env.MDE_STARTUP_COUNTER_FILE; else process.env.MDE_STARTUP_COUNTER_FILE = previousCounter;
    if (previousPersistence === undefined) delete process.env.MDE_PERSISTENCE; else process.env.MDE_PERSISTENCE = previousPersistence;
    app.cleanup();
  }
}

test("knowledge mode loads Specs without constructing an execution store", async () => {
  await withFixture("knowledge", async (context, app) => {
    assert.equal(context.workbenchMode, "knowledge");
    assert.equal(context.executionEnabled, false);
    assert.equal(context.store, null);
    assert.ok(context.entities.has("Widget"));
    assert.equal(fs.existsSync(path.join(app.appDir, "data.json")), true);
  });
});

test("execution mode creates the store used by the Dynamic API", async () => {
  await withFixture("execution", async (context) => {
    assert.equal(context.workbenchMode, "execution");
    assert.equal(context.executionEnabled, true);
    assert.ok(context.store);
    assert.equal(typeof context.store.list, "function");
  });
});
