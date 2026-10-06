import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { applyAuthorizationFile } from "../meta-model.ts";
import { authorizationDecision } from "../src/engine/authorization.ts";

const entity = () => ({
  name: "TimeEntry", type: "entity",
  operations: { create: {}, get: {}, list: {}, update: {}, submit: {}, approveApproved: {}, approveDraft: {} },
  authorization: { create: { Technician: "Yes" } }, // the spec's own table, replaced by the file
});

function withFile(content) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mde-auth-file-")), "authorization.json");
  fs.writeFileSync(file, JSON.stringify(content));
  return file;
}

test("authorization file: an entity it names gets exactly its grants; read covers get and list; a split operation takes its name's", () => {
  const entities = new Map([["TimeEntry", entity()]]);
  const covered = applyAuthorizationFile(entities, withFile({ $comment: "generated", timeentry: { create: ["technician"], read: ["technician", "manager"], approve: ["manager"] } }));
  assert.deepEqual(covered, ["TimeEntry"], "entity names match whatever their case");
  const e = entities.get("TimeEntry");
  const may = (op, role) => authorizationDecision(e, op, role).allowed;
  assert.equal(may("create", "technician"), true);
  assert.equal(may("create", "Technician"), true, "roles match whatever their case");
  assert.equal(may("list", "manager"), true);
  assert.equal(may("get", "manager"), true);
  assert.equal(may("approveApproved", "manager"), true);
  assert.equal(may("approveDraft", "manager"), true);
  assert.equal(may("approveDraft", "technician"), false);
  assert.equal(may("update", "technician"), false, "an operation the file does not list is denied to every role");
  assert.equal(may("submit", "manager"), false);
});

test("authorization file: no file changes nothing; an unknown entity or a malformed grant is an error", () => {
  const entities = new Map([["TimeEntry", entity()]]);
  assert.deepEqual(applyAuthorizationFile(entities, path.join(os.tmpdir(), "no-such-dir", "authorization.json")), []);
  assert.deepEqual(entities.get("TimeEntry").authorization, { create: { Technician: "Yes" } }, "the spec's table stays when there is no file");
  assert.throws(() => applyAuthorizationFile(entities, withFile({ Invoice: { create: ["clerk"] } })), /"Invoice" is not an entity/);
  assert.throws(() => applyAuthorizationFile(entities, withFile({ TimeEntry: { create: "technician" } })), /must list role names/);
});
