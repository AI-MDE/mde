// The model loader (src/meta/model.ts): the application's model from its design alone.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadModel, hasModel, ModelError, loadApplication } from "../meta.ts";
import { loadSeed } from "../src/engine/seed.js";
import { JsonStore } from "../src/store/json-store.ts";
import { createEngine } from "../src/engine/engine.ts";

const req = "specs/requirements/capabilities/projects";
const design = () => ({
  type: "capability-design",
  capability: "projects",
  realizes: `${req}/overview.md`,
  entities: {
    Project: {
      realizes: `${req}/project/project.md`,
      title: "Project", description: "A piece of client work.",
      storage: { table: "projects" },
      attributes: {
        id: { title: "Id", businessType: "uuid", column: "id", type: "uuid", nullable: false, key: "primary" },
        name: { title: "Name", businessType: "string", column: "name", type: "text", nullable: false },
        budget: { title: "Budget", description: "In euros.", businessType: "decimal", column: "budget", type: "numeric(12,2)", nullable: true },
        status: { title: "Status", businessType: "enum", values: ["Open", "Closed", "Cancelled"], column: "status", type: "text", nullable: false, default: "Open" },
        closedOn: { title: "Closed on", businessType: "date", column: "closed_on", type: "date", nullable: true },
      },
      relationships: {},
      label: ["name"],
      states: {
        attribute: "status", values: ["Open", "Closed", "Cancelled"], initial: "Open",
        transitions: [{ from: "Open", to: "Closed", operation: "close" }, { from: "Open", to: "Cancelled", operation: "close" }],
      },
      operations: {
        create: { inputs: ["name", "budget"], outputs: "record", enforces: [{ rule: "budget-set", where: "service", refusal: { status: 422, code: "business-rule" } }] },
        read: { inputs: [], outputs: "record" },
        close: { title: "Close", inputs: [], outputs: "record" },
      },
    },
    Assignment: {
      realizes: `${req}/project/assignment.md`,
      title: "Assignment", plural: "Assignments", description: "Someone on a project.",
      storage: { table: "assignments" },
      attributes: {
        id: { title: "Id", businessType: "uuid", column: "id", type: "uuid", nullable: false, key: "primary" },
        person: { title: "Person", businessType: "string", column: "person", type: "text", nullable: false },
      },
      relationships: { onProject: { title: "Project", column: "project_id", references: "Project", nullable: false, onDelete: "restrict", index: true } },
      label: ["person"],
      states: null,
      operations: { create: { inputs: ["person", "onProject"], outputs: "record", enforces: [{ rule: "capacity", where: "service", refusal: { status: 422, code: "business-rule" } }] } },
    },
  },
  rules: {
    "budget-set": { realizes: `${req}/project/project.md`, title: "Budget set", text: "A project starts with a budget.", entity: "Project", kind: "precondition", when: { budget: { condition: "present" } }, message: "Give the project a budget." },
    "closed-on": { realizes: `${req}/project/project.md`, title: "Closed on", text: "A closed project has its closing date.", entity: "Project", kind: "constraint", when: { status: "Closed" }, forbid: { closedOn: "absent" }, message: "A closed project needs its closing date." },
    capacity: { realizes: "specs/requirements/rules/capacity.md", title: "Capacity", text: "No one works on more than three projects.", entity: "Assignment", kind: "code", message: "Already on three projects." },
  },
  useCases: {
    "staff-project": {
      realizes: `${req}/use-cases/staff-project.md`, title: "Staff a project", goal: "Put people on a project.",
      steps: ["Open the project.", "Add each person."], actors: ["coordinator"],
      operations: ["Project.read", "Assignment.create"], pages: ["project"],
    },
  },
  pages: {
    project: {
      realizes: "specs/design/page-set.md#project", title: "Project", route: "/projects/:id", kind: "detail", entity: "Project",
      roles: ["coordinator"], fields: ["name", "budget", "status"], actions: ["Project.close"], links: [],
      measures: [{ title: "Open projects", entity: "Project", aggregate: "count", where: { status: "Open" } }],
    },
  },
});

function app(designs, authorization) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "model-"));
  for (const [capability, json] of Object.entries(designs)) {
    fs.mkdirSync(path.join(root, "specs", "design", "capabilities", capability), { recursive: true });
    fs.writeFileSync(path.join(root, "specs", "design", "capabilities", capability, "design.json"), JSON.stringify(json));
  }
  if (authorization) fs.writeFileSync(path.join(root, "specs", "design", "authorization.json"), JSON.stringify(authorization));
  return path.join(root, "specs");
}

test("loadModel: entities as the engine runs them, from the design alone", () => {
  const model = loadModel(app({ projects: design() }));
  const project = model.entities.get("Project");
  assert.equal(project.title, "Project");
  assert.equal(project.plural, "Projects");
  assert.equal(project.description, "A piece of client work.");
  assert.equal(project.key, "id");
  assert.deepEqual(project.attributes.id, { type: "uuid", label: "Id", column: "id", generated: true, required: true });
  assert.deepEqual(project.attributes.name, { type: "string", label: "Name", column: "name", required: true });
  assert.deepEqual(project.attributes.budget, { type: "number", label: "Budget", column: "budget", description: "In euros." });
  assert.deepEqual(project.attributes.status, { type: "enum", label: "Status", column: "status", values: ["Open", "Closed", "Cancelled"], default: "Open", required: true });
  assert.equal(project.display, "name");
  assert.deepEqual(project.states, { initial: "Open", values: ["Open", "Closed", "Cancelled"] });
  assert.equal(project.stateAttribute, "status");
  // One operation to two states is one transition per target.
  assert.deepEqual(Object.keys(project.transitions).sort(), ["closeCancelled", "closeClosed"]);
  assert.deepEqual(Object.keys(project.operations).sort(), ["closeCancelled", "closeClosed", "create", "get", "list"]);
  assert.deepEqual(project.operations.create.rules, ["budget-set"]);
  assert.equal(project.rules["closed-on"].kind, "constraint");
  assert.equal(project.rules["closed-on"].message, "A closed project needs its closing date.");
  // A relationship is a reference by its name; the parent side is derived.
  const assignment = model.entities.get("Assignment");
  assert.deepEqual(assignment.attributes.onProject, { type: "reference", entity: "Project", label: "Project", column: "project_id", required: true });
  assert.equal(project.relationships.assignments.foreignKey, "onProject");
  assert.equal(assignment.rules.capacity.kind, "code");
  assert.equal(assignment.operations.create.rules, undefined);   // a code rule is not the engine's to evaluate
  // Where each came from: its requirement, for clients that open it.
  assert.match(model.entities.sourceFiles.get("Project"), /project[\\/]project\.md$/);
});

test("loadModel: rules, use cases, pages, and roles", () => {
  const specs = app({ projects: design() }, {
    $comment: "generated",
    roles: { coordinator: { title: "Coordinator", description: "Staffs projects." } },
    Project: { read: ["coordinator"] },
    Assignment: { create: ["coordinator"], read: ["coordinator"] },
  });
  const model = loadModel(specs);
  assert.deepEqual([...model.rules.keys()].sort(), ["budget-set", "capacity", "closed-on"]);
  const useCase = model.useCases.get("Staff a project");
  assert.equal(useCase.goal, "Put people on a project.");
  assert.deepEqual(useCase.flow, ["Open the project.", "Add each person."]);
  assert.deepEqual(useCase.operations.map((o) => `${o.entity}.${o.operation}`), ["Project.read", "Assignment.create"]);
  assert.equal(model.pages.get("project").measures[0].aggregate, "count");
  assert.deepEqual(model.roles.get("coordinator"), { id: "coordinator", title: "Coordinator", description: "Staffs projects." });
  // The grants apply; `roles` is not an entity.
  assert.deepEqual(model.entities.get("Assignment").authorization.create, { coordinator: "Yes" });
  assert.deepEqual(model.capabilities, ["projects"]);
  assert.equal(model.files.length, 2);
});

test("loadModel: the engine enforces the design's rules, with their messages", async () => {
  const { entities } = loadModel(app({ projects: design() }));
  const engine = createEngine({ entities, store: new JsonStore({ entities }) });
  await assert.rejects(engine.run("Project", "create", { data: { name: "Apollo" } }), /Give the project a budget/);
  const apollo = await engine.run("Project", "create", { data: { name: "Apollo", budget: 1000 } });
  assert.equal(apollo.status, "Open");
  await assert.rejects(engine.run("Project", "closeClosed", { id: apollo.id }), /needs its closing date/);
  const cancelled = await engine.run("Project", "closeCancelled", { id: apollo.id });
  assert.equal(cancelled.status, "Cancelled");
});

test("loadModel: an invalid design does not load, and every problem is named with its file", () => {
  const broken = design();
  delete broken.entities.Project.title;
  broken.entities.Project.attributes.status.values = undefined;
  broken.entities.Assignment.operations.create.enforces[0].rule = "no-such-rule";
  assert.throws(() => loadModel(app({ projects: broken })), (e) => {
    assert.ok(e instanceof ModelError);
    assert.ok(e.problems.some((p) => /design\.json: \.entities\.Project: has no title/.test(p)), e.message);
    assert.ok(e.problems.some((p) => /attributes\.status: has no values/.test(p)), e.message);
    return true;
  });
  const unknownRule = design();
  unknownRule.entities.Assignment.operations.create.enforces[0].rule = "no-such-rule";
  assert.throws(() => loadModel(app({ projects: unknownRule })), /Assignment\.create enforces no-such-rule, which is not a designed rule/);
  const wrongFolder = design();
  assert.throws(() => loadModel(app({ elsewhere: wrongFolder })), /names the capability projects, not its folder's elsewhere/);
});

test("loadModel: an entity designed in two capabilities is a problem; no design is an empty model", () => {
  const second = design();
  second.capability = "other";
  assert.throws(() => loadModel(app({ projects: design(), other: second })), /the entity Project is designed in more than one capability/);
  const empty = app({});
  assert.equal(hasModel(empty), false);
  const model = loadModel(empty);
  assert.equal(model.entities.size, 0);
  assert.equal(model.useCases.size, 0);
});

test("loadApplication: the design when there is one; the requirements for an application not yet designed", async () => {
  const designed = await loadApplication(app({ projects: design() }));
  assert.equal(designed.source, "design");
  assert.equal(designed.rules.size, 3);
  // No design: the requirement readers, as before.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "model-req-"));
  const abe = path.join(root, "specs", "requirements", "capabilities", "sales", "order");
  fs.mkdirSync(abe, { recursive: true });
  fs.writeFileSync(path.join(abe, "order.md"), [
    "---", "type: entity", "title: Order", "---", "", "# Order", "", "## Attributes", "",
    "| Attribute | Type | Required | Description |", "|---|---|---|---|", "| id | uuid | Yes | Identity. |", "| number | string | Yes | Order number. |", "",
  ].join("\n"));
  const undesigned = await loadApplication(path.join(root, "specs"));
  assert.equal(undesigned.source, "requirements");
  assert.deepEqual([...undesigned.entities.keys()], ["Order"]);
  // An invalid design is not passed over for the requirements: it does not load.
  const broken = design();
  delete broken.entities.Project.title;
  await assert.rejects(loadApplication(app({ projects: broken })), ModelError);
});

test("loadSeed: a field written as the column the design stores it in is the attribute stored there", async () => {
  const specs = app({ projects: design() });
  const { entities } = loadModel(specs);
  const store = new JsonStore({ entities }), engine = createEngine({ entities, store });
  const seed = path.join(path.dirname(specs), "seed.json");
  fs.writeFileSync(seed, JSON.stringify({
    projects: [{ id: "p1", name: "Apollo", budget: 10 }],
    assignments: [{ id: "a1", person: "Ada", project_id: "p1" }, { id: "a2", person: "Grace", projectId: "p1" }],
  }));
  assert.equal(await loadSeed(engine, seed), 3);
  assert.deepEqual((await store.all("Assignment")).map((a) => a.onProject), ["p1", "p1"]);
});
