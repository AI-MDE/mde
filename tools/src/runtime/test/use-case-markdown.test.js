import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadUseCases } from "../src/meta/requirements/use-case.ts";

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

test("a section written as a paragraph, not a list, is read as one item", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "use-cases-md-"));
  fs.writeFileSync(path.join(dir, "assign.md"), "---\ntype: use-case\ntitle: Assign\n---\n\n# Assign\n\n## Preconditions\n\nThe actor acts in the named\nbusiness responsibility.\n\n## Flow\n\n1. Coordinator selects Project.\n\n## Alternatives / Conditions\n\nMissing employee prevents assignment.\n");
  const uc = loadUseCases(dir).get("Assign");
  assert.deepEqual(uc.preconditions, ["The actor acts in the named business responsibility."]);
  assert.deepEqual(uc.alternatives, ["Missing employee prevents assignment."]);
  assert.deepEqual(uc.flow, ["Coordinator selects Project."]);
  assert.deepEqual(uc.input, [], "no section, no item");
});

test("an enhanced use case: each step's operations, waits, named outcomes, anchored alternatives, and the use case before it", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "use-cases-md-"));
  fs.writeFileSync(path.join(dir, "assign.md"), [
    "---", "type: use-case", "title: Assign", "---", "", "# Assign", "",
    "## Flow", "",
    "1. The Coordinator selects the project.", "   - [Project](../project/project.md) — Read",
    "2. The Coordinator proposes the assignment; the system checks it,", "   and records it.", "   - [ProjectAssignment](../project/project-assignment.md) — Create",
    "3. **Waits** for the People Manager's approval, at most 3 days.", "   - [ProjectAssignment](../project/project-assignment.md) — Approve",
    "4. The Coordinator sees the commitment.", "",
    "## Alternatives / Conditions", "",
    "- **At 2, the allocation would exceed 100%** — the system refuses → back to 2, or **Refused**.",
    "- **At any step, the Coordinator cancels** → **Cancelled**.", "",
    "## Outcome", "",
    "- **Assigned** — the commitment exists.", "- **Refused** — nothing new.", "- **Cancelled** — nothing changed.", "",
    "## Related Use Cases", "",
    "- Preceded by [Prepare client project](prepare-client-project.md), outcome **Prepared**.", "",
  ].join("\n"));
  const uc = loadUseCases(dir).get("Assign");
  assert.deepEqual(uc.flowSteps.map((s) => [s.n, s.wait, s.operations.map((o) => `${o.entity}.${o.operation}`)]), [
    [1, false, ["Project.Read"]], [2, false, ["ProjectAssignment.Create"]], [3, true, ["ProjectAssignment.Approve"]], [4, false, []],
  ]);
  assert.equal(uc.flow[1], "The Coordinator proposes the assignment; the system checks it, and records it.", "an indented line continues its step");
  assert.deepEqual(uc.operations.map((o) => `${o.entity}.${o.operation}`), ["Project.Read", "ProjectAssignment.Create", "ProjectAssignment.Approve"], "the operations are the steps', with no list written");
  assert.deepEqual(uc.outcomes.map((o) => o.name), ["Assigned", "Refused", "Cancelled"]);
  assert.deepEqual(uc.branches, [
    { at: 2, condition: "the allocation would exceed 100%", text: "the system refuses", to: [{ step: 2 }, { outcome: "Refused" }] },
    { at: null, condition: "the Coordinator cancels", text: "", to: [{ outcome: "Cancelled" }] },
  ]);
  assert.deepEqual(uc.precededBy, [{ useCase: "Prepare client project", file: "prepare-client-project", outcome: "Prepared" }]);
});
