import test from "node:test";
import assert from "node:assert/strict";
import { appliesTo, storageFor } from "../../cli/design-model.mjs";

test("scope words: the Method's (application, relation) and the tools' (app, relationship) are the same", () => {
  assert.ok(appliesTo({ appliesTo: "application" }, "app"));
  assert.ok(appliesTo({ appliesTo: "app" }, "application"));
  assert.ok(appliesTo({ appliesTo: ["entity", "relation"] }, "relationship"));
  assert.ok(!appliesTo({ appliesTo: "entity" }, "operation"));
});

test("storage: each to-one relationship is stored as <referenced entity>_id, unless the design names the column", () => {
  const catalog = { terms: {}, defaults: {} };
  const designs = [{ file: "d.json", entities: { WorkItem: {}, Contact: { storage: { columns: { Client: "owner_id" } } } } }];
  const work = storageFor("WorkItem", ["title"], { catalog, designs, references: ["Engagement", "Assignment"] });
  assert.deepEqual(work.columns.map((c) => [c.column, c.attribute]), [["title", "title"], ["engagement_id", "foreign key: Engagement"], ["assignment_id", "foreign key: Assignment"]]);
  const contact = storageFor("Contact", ["name"], { catalog, designs, references: ["Client"] });
  assert.ok(contact.columns.some((c) => c.column === "owner_id" && c.attribute === "foreign key: Client"));
});
