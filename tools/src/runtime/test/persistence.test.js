import test from "node:test";
import assert from "node:assert/strict";
import { persistenceMode } from "../src/repository/persistence.js";

test("JSON persistence is the default", () => {
  assert.equal(persistenceMode({}), "json");
});

test("persistence selection is case insensitive", () => {
  assert.equal(persistenceMode({ MDE_PERSISTENCE: "Postgres" }), "postgres");
});

test("unknown persistence modes are rejected", () => {
  assert.throws(() => persistenceMode({ MDE_PERSISTENCE: "memory" }), /must be one of/);
});
