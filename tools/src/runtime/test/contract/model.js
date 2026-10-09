// The test model for the runtime contract (SCENARIOS.md). Markdown entities as the Method writes
// them (Customer and Equipment in an ABE folder, Person in the legacy requirements/entities/),
// JSON entities for what Markdown cannot express (ServiceRequest's rule and authorization, the
// LoopA/LoopB display cycle), executable and broken use cases, a Markdown walkthrough, and a
// seed with readable ids.
import fs from "node:fs";
import path from "node:path";

const ops = "\n## Operations\n\n- **Create** — add one.\n- **Read** — list and view.\n- **Update** — change one.\n- **Delete** — remove one.\n";
const attrs = (rows) => "\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n" + rows.map((r) => `| ${r.join(" | ")} |`).join("\n") + "\n";
const entityMd = (title, purpose, rows) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Purpose\n\n${purpose}\n${attrs(rows)}${ops}`;
const crud = { create: { action: "create" }, get: { action: "get" }, list: { action: "list" }, update: { action: "update" }, delete: { action: "delete" } };

export const FILES = {
  "specs/requirements/capabilities/service/overview.md": "---\ntype: capability\ntitle: Service\n---\n\n# Service\n\n## Purpose\n\nKeep customers' equipment working.\n",
  "specs/requirements/capabilities/service/customer/customer.md": entityMd("Customer", "A business we serve.", [
    ["id", "uuid", "Yes", ""], ["name", "string", "Yes", ""], ["tier", "enum(Gold, Silver)", "", ""], ["active", "boolean", "", ""], ["credit", "number", "", ""],
  ]),
  "specs/requirements/capabilities/service/customer/equipment.md": entityMd("Equipment", "A machine a customer owns.", [
    ["id", "uuid", "Yes", ""], ["serial", "string", "Yes", ""], ["customer", "Customer", "Yes", ""], ["owner", "Person", "", ""],
  ]),
  "specs/requirements/entities/person.md": entityMd("Person", "Someone named on equipment.", [
    ["id", "uuid", "Yes", ""], ["firstName", "string", "Yes", ""], ["lastName", "string", "Yes", ""],
  ]),
  "specs/requirements/entities/service-request.json": JSON.stringify({
    type: "entity", name: "ServiceRequest", key: "id", display: "title",
    attributes: {
      id: { type: "uuid", generated: true }, title: { type: "string", required: true },
      status: { type: "enum", values: ["Draft", "Submitted", "Accepted"], default: "Draft" },
      technician: { type: "string" }, equipment: { type: "reference", entity: "Equipment" },
    },
    operations: { ...crud, submit: { action: "transition", transition: "submit" }, accept: { action: "transition", transition: "accept" } },
    transitions: { submit: { from: ["Draft"], to: "Submitted" }, accept: { from: ["Submitted"], to: "Accepted" } },
    stateAttribute: "status",
    rules: { "needs-technician": { kind: "constraint", message: "An accepted request needs a technician.", when: { status: "Accepted" }, forbid: { technician: { condition: "absent" } } } },
    authorization: {
      list: { Dispatcher: "Yes", Manager: "Yes" }, get: { Dispatcher: "Yes", Manager: "Yes" },
      create: { Dispatcher: "Yes", Manager: "No" }, update: { Dispatcher: "Yes", Manager: "Yes" }, delete: { Dispatcher: "No", Manager: "Yes" },
      submit: { Dispatcher: "Yes", Manager: "No" }, accept: { Dispatcher: "No", Manager: "Yes" },
    },
    features: { "audit-trail": { enabled: true, history: "full" } },
  }, null, 2),
  "specs/requirements/entities/loop-a.json": JSON.stringify({ type: "entity", name: "LoopA", key: "id", display: "b", attributes: { id: { type: "uuid", generated: true }, b: { type: "reference", entity: "LoopB" } }, operations: crud }, null, 2),
  "specs/requirements/entities/loop-b.json": JSON.stringify({ type: "entity", name: "LoopB", key: "id", display: "a", attributes: { id: { type: "uuid", generated: true }, a: { type: "reference", entity: "LoopA" } }, operations: crud }, null, 2),
  "specs/requirements/use-cases/submit-and-accept.json": JSON.stringify({
    type: "use-case", name: "SubmitAndAccept", inputs: { request: { entity: "ServiceRequest" } }, outcome: "The request is accepted.",
    steps: [{ title: "Submit", invoke: { entity: "$request", operation: "submit" } }, { title: "Accept", invoke: { entity: "$request", operation: "accept" } }],
  }, null, 2),
  "specs/requirements/use-cases/broken.json": JSON.stringify({ type: "use-case", name: "Broken", inputs: {}, steps: [{ invoke: { entity: "$missing", operation: "submit" } }] }, null, 2),
  "specs/requirements/use-cases/walk-through.md": "---\ntype: use-case\ntitle: Walk Through\n---\n\n# Walk Through\n\n## Goal\n\nLook around.\n\n## Flow\n\n1. Someone looks.\n",
  ".env": "SECRET_TOKEN=topsecret-value\n",
};

export const SEED = {
  Customer: [
    { id: "cust-1", name: "Acme", tier: "Gold", active: true, credit: 500 },
    { id: "cust-2", name: "Beta", tier: "silver", active: false, credit: 100 },
  ],
  Person: [{ id: "p-1", firstName: "Ada", lastName: "Lovelace" }],
  Equipment: [
    { id: "eq-1", serial: "SN-1", customer: "cust-1", owner: "p-1" },
    { id: "eq-bad", serial: "SN-X", customer: "no-such-customer" },
  ],
  ServiceRequest: [{ id: "sr-1", title: "Fix the pump", equipment: "eq-1" }],
};

// Writes the model into a test app made by makeTestApp: its files, its seed (the data file
// removed, so the seed loads on first start), and a workbench.json that leaves the entity and use
// case folders unconfigured, so the runtime reads the ABE folders and the legacy ones.
export function writeContractModel(appDir) {
  for (const [rel, text] of Object.entries(FILES)) {
    const file = path.join(appDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  fs.rmSync(path.join(appDir, "specs", "requirements", "entities", "widget.json"), { force: true });
  fs.writeFileSync(path.join(appDir, "seed.json"), JSON.stringify(SEED, null, 2));
  fs.rmSync(path.join(appDir, "data.json"), { force: true });
  fs.writeFileSync(path.join(appDir, "workbench.json"), JSON.stringify({
    type: "app-config",
    Application: { name: "Contract App", specs: { data: "data.json", seed: "seed.json", notes: "notes.jsonl" } },
    navigation: { Specs: "specs" },
  }, null, 2));
}
