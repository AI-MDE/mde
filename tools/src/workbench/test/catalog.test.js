// The tools' catalogs (tools/features.yml, tools/rules.yml): every reference there, every rule that holds proved by a
// test (@holds:<id>, and @never:<id> when it says never), no test naming a rule that isn't there (../../../AGENTS.md).
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Catalog } from "@omnibuilder/runtime/testing";

const TOOLS = fileURLToPath(new URL("../../../", import.meta.url));

test("the catalogs: features.yml and rules.yml are whole, and every rule that holds is proved by a test", () => {
  const catalog = new Catalog(TOOLS, { testDirs: ["src/workbench/test", "src/workbench/src/families", "src/markdown-dsl/tests"] });
  assert.deepEqual(catalog.problems(), []);
});
