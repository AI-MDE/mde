import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadUseCases } from "../src/meta-model/use-case.ts";

const spec = `---
type: use-case
title: Review Leave Request
description: An HR Manager approves or rejects a submitted request.
---

# Review Leave Request

## Goal

Decide a [Leave Request](../entities/leave-request.md).

## Actors

- [HR Manager](../roles/hr-manager.md)

## Preconditions

- The request is Submitted.

## Flow

1. HR Manager opens the request.
2. HR Manager approves or rejects it.

## Outcome

The request is Approved or Rejected.

## Invoked Entity Operations

- [LeaveRequest](../entities/leave-request.md) — Approve / Reject
- [Assignment](../entities/assignment.md) — End (any Active assignments)
`;

test("a Markdown use case is read for the walkthrough: its prose, and its invoked operations one by one", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "use-cases-md-"));
  fs.writeFileSync(path.join(dir, "review-leave-request.md"), spec.replace(/\n/g, "\r\n"));
  fs.writeFileSync(path.join(dir, "notes.md"), "# Not a use case\n");
  const useCases = loadUseCases(dir);
  assert.deepEqual([...useCases.keys()], ["Review Leave Request"], "keyed by its title, as the Workbench names it");
  const uc = useCases.get("Review Leave Request");
  assert.equal(uc.walkthrough, true);
  assert.equal(uc.steps, undefined, "prose is not executed");
  assert.equal(uc.goal, "Decide a Leave Request.");
  assert.deepEqual(uc.actors, ["HR Manager"]);
  assert.deepEqual(uc.flow, ["HR Manager opens the request.", "HR Manager approves or rejects it."]);
  assert.deepEqual(uc.operations, [
    { entity: "LeaveRequest", entityFile: "leave-request", operation: "Approve" },
    { entity: "LeaveRequest", entityFile: "leave-request", operation: "Reject" },
    { entity: "Assignment", entityFile: "assignment", operation: "End", note: "any Active assignments" },
  ]);
});
