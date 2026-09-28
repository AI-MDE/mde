// End-to-end tests against the real app/ sample (Employee HR), not synthetic fixtures — loads
// the actual entity/use-case knowledge under app/specs/ and drives it through App/Entity/Process,
// the same classes the live Workbench uses. This is the regression net for Process's transaction
// boundary: TransferAndAssignSkill (app/specs/use-cases/transfer-and-assign-skill.json) invokes
// Employee.transfer then Employee.assignSkill as two steps of one Process, so a failure in step 2
// must not leave step 1's mutation committed.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEntities } from "../src/meta-model/entity.ts";
import { loadUseCases } from "../src/meta-model/use-case.ts";
import { MemoryStore } from "../src/repository/memory-repository.js";
import { App } from "../src/app/App.ts";

// This test file lives at mde/tools/src/runtime/test/ — 5 levels below the workspace root,
// where samples/app/ (the real Employee HR sample this test exercises) lives.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");

async function loadSampleApp() {
  const entities = await loadEntities(path.join(root, "samples/app/specs/entities"));
  const useCases = loadUseCases(path.join(root, "samples/app/specs/use-cases"));
  const repository = new MemoryStore(entities);
  const app = new App({ metaModel: { entities, useCases }, repository });
  return { app, entities, useCases, repository };
}

test("the real app/ entity and use-case knowledge loads without error", async () => {
  const { entities, useCases } = await loadSampleApp();
  assert.ok(entities.has("Employee"));
  assert.ok(entities.has("Department"));
  assert.ok(entities.has("Skill"));
  assert.ok(useCases.has("TransferAndAssignSkill"));
});

test("TransferAndAssignSkill runs both steps against the real Employee/Department/Skill knowledge", async () => {
  const { app, repository } = await loadSampleApp();
  const department = repository.execute("Department", "create", { data: { name: "Engineering" } });
  const target = repository.execute("Department", "create", { data: { name: "Sales" } });
  const skill = repository.execute("Skill", "create", { data: { name: "Negotiation" } });
  const employee = repository.execute("Employee", "create", {
    data: { name: "Ada Lovelace", email: "ada@example.com", department: department.departmentId },
  });

  const outcome = await app.executeProcess("TransferAndAssignSkill", {
    employee: employee.employeeId, department: target.departmentId, skill: skill.skillId, level: "Advanced",
  });

  assert.equal(outcome.results.length, 2, "both declared steps ran");
  const afterBoth = repository.get("Employee", employee.employeeId);
  assert.equal(afterBoth.department, target.departmentId, "step 1 (transfer) applied");
  const skills = repository.list("EmployeeSkill", { employee: employee.employeeId });
  assert.equal(skills.length, 1, "step 2 (assignSkill) applied");
});

test("when step 2 fails, step 1's mutation is not left committed", async () => {
  // Same use case, but the skill reference is invalid so step 2 (assignSkill) throws after
  // step 1 (transfer) has already mutated the employee's department. A Process that shares one
  // transaction across its steps must roll transfer back.
  const { app, repository } = await loadSampleApp();
  const department = repository.execute("Department", "create", { data: { name: "Engineering" } });
  const target = repository.execute("Department", "create", { data: { name: "Sales" } });
  const employee = repository.execute("Employee", "create", {
    data: { name: "Ada Lovelace", email: "ada@example.com", department: department.departmentId },
  });

  await assert.rejects(
    () => app.executeProcess("TransferAndAssignSkill", {
      employee: employee.employeeId, department: target.departmentId, skill: "00000000-0000-0000-0000-000000000000", level: "Advanced",
    }),
    /Reference not found/
  );

  const afterFailure = repository.get("Employee", employee.employeeId);
  assert.equal(afterFailure.department, department.departmentId,
    "transfer must be rolled back when a later step in the same Process fails");
});

test("a record created by an earlier step is removed on rollback, not left orphaned", async () => {
  // assignSkill's action is "create" (a new EmployeeSkill row), so running it as step 1 and then
  // failing step 2 (an invalid transfer target) checks that rollback undoes a create, not just an
  // in-place update — MemoryStore mutates existing records in place, but a created record is a
  // brand-new Map entry that a shallow/no-op rollback would simply leave behind.
  const { app, entities, repository } = await loadSampleApp();
  const department = repository.execute("Department", "create", { data: { name: "Engineering" } });
  const skill = repository.execute("Skill", "create", { data: { name: "Negotiation" } });
  const employee = repository.execute("Employee", "create", {
    data: { name: "Ada Lovelace", email: "ada@example.com", department: department.departmentId },
  });

  const useCases = new Map([["AssignSkillThenBadTransfer", {
    type: "use-case", name: "AssignSkillThenBadTransfer",
    inputs: { employee: { entity: "Employee" }, skill: { entity: "Skill" }, level: { type: "string" }, department: { entity: "Department" } },
    steps: [
      { invoke: { entity: "$employee", operation: "assignSkill", arguments: { skill: "$skill", level: "$level" } } },
      { invoke: { entity: "$employee", operation: "transfer", arguments: { department: "$department" } } },
    ],
  }]]);
  const testApp = new (app.constructor)({ metaModel: { entities, useCases }, repository });

  await assert.rejects(
    () => testApp.executeProcess("AssignSkillThenBadTransfer", {
      employee: employee.employeeId, skill: skill.skillId, level: "Advanced", department: "00000000-0000-0000-0000-000000000000",
    })
  );

  const skills = repository.list("EmployeeSkill", { employee: employee.employeeId });
  assert.equal(skills.length, 0, "the EmployeeSkill row step 1 created must not survive rollback");
});
