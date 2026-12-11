// The MDE runtime ships the design schema and the Feature catalog it validates a design against
// (@omnibuilder/runtime's schemas/, mde specs/architecture/framework-first.md), for an application started
// with no Method copy. They must be the Method's: a change to the Method's is copied there too.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const method = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "method");
const shipped = (file) => createRequire(import.meta.url).resolve(`@omnibuilder/runtime/schemas/${file}`);
const same = (a, b) => JSON.stringify(JSON.parse(fs.readFileSync(a, "utf8"))) === JSON.stringify(JSON.parse(fs.readFileSync(b, "utf8")));

test("the runtime's shipped design schema is the Method's", () => {
  assert.ok(same(path.join(method, "metamodel", "design", "model", "capability-design.schema.json"), shipped("capability-design.schema.json")),
    "copy method/metamodel/design/model/capability-design.schema.json to the runtime's schemas/");
});

test("the runtime's shipped Feature catalog is the Method's", () => {
  assert.ok(same(path.join(method, "optional-features", "catalog.json"), shipped("feature-catalog.json")),
    "copy method/optional-features/catalog.json to the runtime's schemas/feature-catalog.json");
});
