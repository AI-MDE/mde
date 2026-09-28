import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generatePostgresSchema } from "../src/repository/postgres-schema.js";
import { loadEntities } from "../src/meta-model/entity.ts";

// This test file lives at mde/tools/src/runtime/test/ — 5 levels below the workspace root,
// where samples/app/database/schema.sql (the checked-in schema this test validates against) lives.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");

test("PostgreSQL schema is derived generically from entity knowledge", () => {
  const entities = new Map([
    ["Parent", { name: "Parent", key: "parentId", attributes: {
      parentId: { type: "uuid", generated: true },
      state: { type: "enum", values: ["Open", "Closed"], default: "Open" },
      child: { type: "reference", entity: "Child" },
      createdAt: { type: "datetime", readOnly: true },
      createdBy: { type: "string", readOnly: true },
      updatedAt: { type: "datetime", readOnly: true },
      updatedBy: { type: "string", readOnly: true }
    }, features: { audit: { enabled: true, history: "full" } } }],
    ["Child", { name: "Child", key: "childId", attributes: {
      childId: { type: "uuid", generated: true },
      parent: { type: "reference", entity: "Parent", required: true }
    } }]
  ]);

  const sql = generatePostgresSchema(entities);
  assert.match(sql, /CREATE TABLE "parent"/);
  assert.match(sql, /"parent_id" uuid DEFAULT gen_random_uuid\(\) NOT NULL/);
  assert.match(sql, /CHECK \("state" IN \('Open', 'Closed'\)\)/);
  assert.match(sql, /"created_at" timestamptz/);
  assert.match(sql, /ALTER TABLE "parent"[\s\S]+REFERENCES "child" \("child_id"\)/);
  assert.match(sql, /ALTER TABLE "child"[\s\S]+REFERENCES "parent" \("parent_id"\)/);
  assert.match(sql, /CREATE TABLE "entity_history"/);
});

test("PostgreSQL schema rejects unresolved references", () => {
  const entities = new Map([["Thing", { name: "Thing", key: "id", attributes: {
    id: { type: "uuid" }, owner: { type: "reference", entity: "Missing" }
  } }]]);
  assert.throws(() => generatePostgresSchema(entities), /Unknown reference target/);
});

test("checked-in PostgreSQL schema matches the semantic entity model", async () => {
  const entities = await loadEntities(path.join(root, "samples", "app", "specs", "entities"));
  const checkedIn = fs.readFileSync(path.join(root, "samples", "app", "database", "schema.sql"), "utf8");
  assert.equal(checkedIn, generatePostgresSchema(entities));
});
