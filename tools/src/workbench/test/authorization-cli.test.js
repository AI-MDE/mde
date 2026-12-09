import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deriveAuthorization, generateAuthorization } from "../../cli/authorization.mjs";
import { entityFiles } from "../../cli/entity-files.mjs";
import { runFeatureChecks } from "../../cli/feature-checks.mjs";

// The Use cases row's rules are the Features' checks (method/features/business-requirements/use-case.md,
// application-design/complete-design-json.md), run from their steps.
const methodDir = fileURLToPath(new URL("../../../../method", import.meta.url));
const checkOf = async (dir, id) => (await runFeatureChecks({ project: dir, manifest: {}, methodDir })).results.find((r) => r.id === id);

// A project with one capability: an Order ABE, two roles, and use cases in its use-cases/ folder.
function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-authorization-"));
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  write("specs/requirements/roles/clerk.md", "---\ntype: role\ntitle: Clerk\nid: clerk\n---\n");
  write("specs/requirements/roles/sales-admin.md", "---\ntype: role\ntitle: Sales Admin\nid: salesAdmin\n---\n");
  write("specs/requirements/capabilities/sales/order/order.md", [
    "---", "type: entity", "title: Order", "---", "", "# Order", "", "## Operations", "",
    "- **Create** — open an order", "- **Read** — view it", "- **Submit** — send it", "- **Delete** — not permitted", "",
    "## Transitions", "", "- Draft → Approved: Approve", "",
  ].join("\n"));
  const useCase = (file, actors, ops) => write(`specs/requirements/capabilities/sales/use-cases/${file}.md`, [
    "---", "type: use-case", `title: ${file}`, "---", "", "## Actors", "", ...actors.map((a) => `- [${a}](../../../roles/${a}.md)`), "",
    "## Invoked Entity Operations", "", ...ops.map((o) => `- [Order](../order/order.md) — ${o}`), "",
  ].join("\n"));
  return { dir, write, useCase };
}

test("authorization: an actor of a use case may run what it invokes, and read the entity", () => {
  const { dir, useCase } = project();
  useCase("take-order", ["clerk"], ["Create, Submit (when complete)"]);
  useCase("approve-order", ["sales-admin"], ["Approve", "Read"]);
  const { file, findings } = deriveAuthorization(path.join(dir, "specs"));
  assert.deepEqual(file.Order, { approve: ["salesAdmin"], create: ["clerk"], read: ["clerk", "salesAdmin"], submit: ["clerk"] }, "role ids come from the role specs; notes in parentheses are ignored");
  assert.deepEqual(findings, []);
});

test("authorization: an enhanced use case's operations are read from beneath its steps and its alternatives", async () => {
  const { dir, write } = project();
  write("specs/requirements/capabilities/sales/use-cases/take-order.md", [
    "---", "type: use-case", "title: Take an order", "---", "", "## Actors", "", "- [Clerk](../../../roles/clerk.md)", "",
    "## Flow", "",
    "1. The Clerk opens the order; the system records it.", "   - [Order](../order/order.md) — Create",
    "2. The Clerk sends it; the system checks it is complete.", "   - [Order](../order/order.md) — Submit, Read",
    "3. The Clerk sees it sent.", "",
    "## Alternatives / Conditions", "",
    "- **At 2, the order needs approval at once** — the Clerk approves it → **Approved**.", "  - [Order](../order/order.md) — Approve, Submit", "",
  ].join("\n"));
  const { file, findings, useCases } = deriveAuthorization(path.join(dir, "specs"));
  assert.deepEqual(useCases[0].operations.map((o) => o.operation), ["create", "submit", "read", "approve"], "each once, in the order named");
  assert.deepEqual(file.Order, { approve: ["clerk"], create: ["clerk"], read: ["clerk"], submit: ["clerk"] });
  assert.deepEqual(findings, []);
  assert.equal((await checkOf(dir, "business-requirements-entity/operations-used"))?.status, "passed", "the operations beneath the steps count as invoked");
});

test("authorization: a use case of one operation, or one invoking an undeclared operation, is reported", async () => {
  const { dir, useCase } = project();
  useCase("submit-order", ["clerk"], ["Submit"]);
  useCase("ship-order", ["clerk"], ["Ship", "Read"]);
  const problems = deriveAuthorization(path.join(dir, "specs")).findings.map((f) => `${f.useCase.title}: ${f.problem}`);
  assert.equal(problems.length, 2);
  assert.match(problems.find((p) => p.startsWith("submit-order")), /is a single operation \(`Order\.submit`\)/);
  assert.match(problems.find((p) => p.startsWith("ship-order")), /invokes `Order\.ship`, which `Order` does not declare/);
  // The same rules, as the Use cases check of mde verify.
  const real = await checkOf(dir, "business-requirements-use-case/use-cases-real");
  assert.equal(real.status, "failed");
  assert.ok(real.failures.some((f) => /submit-order is a single operation \(`Order\.submit`\)/.test(f)), real.failures.join("\n"));
  assert.ok(real.failures.some((f) => /ship-order invokes `Order\.ship`, which `Order` does not declare/.test(f)), real.failures.join("\n"));
});

test("authorization: mde authorization writes the file; --check and the verify check report it missing or stale", async () => {
  const { dir, useCase } = project();
  useCase("take-order", ["clerk"], ["Create", "Submit"]);
  assert.equal(generateAuthorization({ project: dir, check: true }).status, "failed", "missing");
  assert.equal(generateAuthorization({ project: dir }).detail, "written from 1 use cases");
  const target = path.join(dir, "specs", "design", "authorization.json");
  assert.match(JSON.parse(fs.readFileSync(target, "utf8")).$comment, /Generated by `mde authorization`/);
  assert.equal(generateAuthorization({ project: dir, check: true }).status, "passed");
  useCase("approve-order", ["sales-admin"], ["Approve", "Read"]);
  assert.match(generateAuthorization({ project: dir, check: true }).detail, /out of date/);
  const check = await checkOf(dir, "complete-design-json/design-use-cases");
  assert.equal(check.status, "failed");
  assert.ok(check.failures.some((f) => /authorization\.json is not the one the use cases derive; run `mde authorization`/.test(f)), check.failures.join("\n"));
});

test("entity-files: a capability's workflows/ folder holds no entities", () => {
  const { dir, write } = project();
  write("specs/requirements/capabilities/sales/workflows/order-to-cash.md", "---\ntype: workflow\ntitle: Order to cash\n---\n");
  write("specs/requirements/capabilities/sales/workflows/stray.md", "---\ntype: entity\ntitle: Stray\n---\n");
  assert.deepEqual(entityFiles(path.join(dir, "specs")).map((f) => path.basename(f)), ["order.md"]);
});

test("entity-files: entities directly under their capability, and in entities' folders with their parts, at any depth; events/ holds none", () => {
  const { dir, write } = project();
  write("specs/requirements/capabilities/sales/customer.md", "---\ntype: entity\ntitle: Customer\n---\n");
  write("specs/requirements/capabilities/sales/order/order-line.md", "---\ntype: entity\ntitle: Order line\n---\n");
  write("specs/requirements/capabilities/sales/order/order-line/line-discount.md", "---\ntype: entity\ntitle: Line discount\n---\n");
  write("specs/requirements/capabilities/sales/order/events/order-placed.md", "---\ntype: business-event\ntitle: Order placed\n---\n");
  assert.deepEqual(entityFiles(path.join(dir, "specs")).map((f) => path.basename(f)).sort(), ["customer.md", "line-discount.md", "order-line.md", "order.md"]);
});

test("authorization: a role whose spec says reads: all reads every entity", () => {
  const { dir, write, useCase } = project();
  write("specs/requirements/roles/auditor.md", "---\ntype: role\ntitle: Auditor\nid: auditor\nreads: all\n---\n");
  useCase("take-order", ["clerk"], ["Create", "Submit"]);
  assert.deepEqual(deriveAuthorization(path.join(dir, "specs")).file.Order.read, ["auditor", "clerk"]);
});

test("authorization: the file names each role, with its title, description, and reads: all, compiled from its spec", () => {
  const { dir, write, useCase } = project();
  write("specs/requirements/roles/auditor.md", "---\ntype: role\ntitle: Auditor\nid: auditor\nreads: all\n---\n\n# Auditor\n\n## Purpose\n\nChecks the books\nonce a year.\n");
  write("specs/requirements/roles/clerk.md", "---\ntype: role\ntitle: Clerk\nid: clerk\ndescription: Takes orders.\n---\n");
  useCase("take-order", ["clerk"], ["Create", "Submit"]);
  assert.deepEqual(deriveAuthorization(path.join(dir, "specs")).file.roles, {
    auditor: { title: "Auditor", description: "Checks the books once a year.", reads: "all" },
    clerk: { title: "Clerk", description: "Takes orders." },
    salesAdmin: { title: "Sales Admin" },
  });
});
