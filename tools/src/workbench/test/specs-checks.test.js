// The Specs' checks (method/verification/specs-steps.mjs), as the Evidence rows they measure: the
// requirements, the architecture, and OKF compliance, run through the Features' checks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rowsOf } from "./checks-support.js";

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-checks-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2));
  }
  return root;
}
const problems = (r) => r.failures.join("\n");
const REQUIREMENT_ROWS = ["entity-placement", "entity-model", "requirement-links", "use-case-references", "operations-used", "roles", "business-rules", "capabilities", "domain"];
const ORDER = (extra = "") => `---\ntype: entity\ntitle: Order\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | key |\n| number | string | Yes | order number |\n| status | enum | Yes | Draft, Submitted |\n\n**Display label:** number\n\n## Relationships\n\n| Related | Role | Cardinality | Kind | Cascade | Description |\n|---|---|---|---|---|---|\n| [Line](line.md) | has | 0..* | composition | delete: cascade | its lines |\n\n## Operations\n\n- **Create** — x.\n- **Submit** — x.\n\n## States\n\n- **Draft** — x.\n- **Submitted** — x.\n\n## Transitions\n\n- Draft → Submitted: Submit\n\n## Rules\n\n- [Credit limit](../../../rules/credit-limit.md).\n${extra}`;
const LINE = "---\ntype: entity\ntitle: Line\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | key |\n| product | string | Yes | what is ordered |\n\n**Display label:** product\n\n## Relationships\n\n| Related | Role | Cardinality | Kind | Cascade | Description |\n|---|---|---|---|---|---|\n| [Order](order.md) | belongs to | 1 | reference | delete: none | its order |\n\n## Operations\n\n- **Create** — x.\n";
const CLEAN = {
  "specs/requirements/domain.md": "---\ntype: domain\ntitle: Shop\n---\n\n## Purpose\n\nSell things.\n\n## Scope / Boundaries\n\nOrders only.\n",
  "specs/requirements/roles/clerk.md": "---\ntype: role\nid: clerk\n---\n",
  "specs/requirements/rules/credit-limit.md": "---\ntype: business-rule\ntitle: Credit limit\n---\n",
  "specs/requirements/capabilities/sales/overview.md": "---\ntype: capability\n---\n\n## ABEs\n\n- [Order](order/order.md)\n",
  "specs/requirements/capabilities/sales/order/order.md": ORDER(),
  "specs/requirements/capabilities/sales/order/line.md": LINE,
  "specs/requirements/capabilities/sales/use-cases/take-order.md": "---\ntype: use-case\ntitle: Take order\n---\n\n## Actors\n\n- [Clerk](../../../roles/clerk.md)\n\n## Invoked Entity Operations\n\n- [Order](../order/order.md) — Create, Submit\n- [Line](../order/line.md) — Create\n",
};

test("requirements: a well-formed set of Specs agrees on every check", async () => {
  const rows = await rowsOf(project(CLEAN));
  assert.deepEqual(REQUIREMENT_ROWS.filter((id) => rows.get(id)?.status !== "passed").map((id) => `${id}: ${rows.get(id)?.status} ${rows.get(id)?.detail}`), []);
});

test("requirements: each check finds what it is for", async () => {
  const r = Object.fromEntries(await rowsOf(project({
    ...CLEAN,
    "specs/requirements/domain.md": "---\ntype: domain\n---\n\n## Purpose\n\nNot yet described.\n",
    "specs/requirements/roles/auditor.md": "---\ntype: role\nid: auditor\n---\n",
    "specs/requirements/capabilities/sales/roles/boss.md": "---\ntype: role\n---\n",
    "specs/requirements/rules/orphan.md": "---\ntype: business-rule\ntitle: Orphan\n---\n",
    "specs/requirements/capabilities/sales/overview.md": "---\ntype: capability\n---\n\n## ABEs\n\nNone listed. See [missing](nowhere.md).\n",
    "specs/requirements/capabilities/sales/order/order.md": ORDER().replace("| status | enum | Yes | Draft, Submitted |", "| status | money | Yes | x |").replace("| 0..* | composition", "| many | composition").replace("- Draft → Submitted: Submit", "- Draft → Shipped: Submit").replace("| id | uuid | Yes | key |\n", ""),
    "specs/requirements/capabilities/sales/order/line.md": LINE.replace("**Display label:** product\n\n", ""),
    "specs/requirements/capabilities/sales/use-cases/take-order.md": "---\ntype: use-case\ntitle: Take order\n---\n\n## Actors\n\n- [Ghost](../ghost.md)\n\n## Invoked Entity Operations\n\n- [Order](../order/order.md) — Create, Ship\n",
  })));
  assert.match(problems(r["entity-model"]), /type `money`/);
  assert.match(problems(r["entity-model"]), /no key/);
  assert.match(problems(r["entity-model"]), /cardinality `many`/);
  assert.match(problems(r["entity-model"]), /names `Shipped`, which is not one of its States/);
  assert.match(problems(r["entity-model"]), /no enum attribute holds its states/);
  assert.match(problems(r["entity-model"]), /no Display label/);
  assert.match(problems(r["requirement-links"]), /links `nowhere\.md`, which does not exist/);
  assert.match(problems(r["use-case-references"]), /is not a role of specs\/requirements\/roles\//);
  assert.match(problems(r["use-case-references"]), /invokes `Order\.ship`, which `Order` does not declare/);
  assert.equal(r["operations-used"].status, "partial");
  assert.match(problems(r["operations-used"]), /invoked by no use case/);
  assert.match(problems(r.roles), /a role outside specs\/requirements\/roles\//);
  assert.match(problems(r.roles), /the actor of no use case/);
  assert.match(problems(r["business-rules"]), /linked from no entity/);
  assert.match(problems(r.capabilities), /no `## Entities` section|does not list its own entity `order`/);
  assert.match(problems(r.domain), /`## Purpose` is not written yet/);
});

test("requirements: without requirements every requirement row is missing, not failed", async () => {
  const rows = await rowsOf(project({ "specs/architecture/overview.md": "---\ntype: architecture\n---\n" }));
  for (const id of ["entity-placement", "entity-model", "domain"]) assert.equal(rows.get(id)?.status, "missing", id);
  assert.match(rows.get("entity-placement").detail, /no requirements yet/);
});

test("architecture: the stack, the Targets, placeholders, and empty decisions", async () => {
  const ok = await rowsOf(project({ "specs/architecture/overview.md": "---\ntype: architecture\nstack: nest-carbon\ntargets: [architecture, api]\n---\n\n## Layers\n\nPage, API, service, repository.\n" }));
  assert.deepEqual(["architecture-overview", "architecture-decisions"].map((id) => ok.get(id).status), ["passed", "passed"]);
  const r = Object.fromEntries(await rowsOf(project({ "specs/architecture/overview.md": "---\ntype: architecture\nstack: cobol-mainframe\ntargets: [architecture, telepathy]\n---\n\n## Layers\n\nTBD\n\n## Hosting\n\n" })));
  assert.match(problems(r["architecture-overview"]), /`cobol-mainframe`, which is not a stack of the Method/);
  assert.match(problems(r["architecture-overview"]), /the Target `telepathy`, which the Method does not have/);
  assert.match(problems(r["architecture-overview"]), /left as a placeholder/);
  assert.match(problems(r["architecture-decisions"]), /Hosting|empty heading/);
});

test("OKF compliance, per output: types the Meta-model defines, reserved files, semantic ids, links", async () => {
  const dir = project({
    "specs/requirements/roles/clerk.md": "---\ntype: role\ntitle: Clerk\n---\n\n# Clerk\n",
    "specs/requirements/roles/UC-001.md": "---\ntype: role\n---\n",
    "specs/requirements/notes.md": "# Notes, no front matter\n",
    "specs/requirements/index.md": "---\ntype: index\n---\n",
    "specs/architecture/overview.md": "---\ntype: architecture\n---\n\n[ok](overview.md) [gone](missing.md)\n",
    "specs/architecture/Weird.md": "---\ntype: Architecture\n---\n",
  });
  const rows = await rowsOf(dir);
  // Three rows share the title "OKF compliance", one per output; each is its Target's.
  const okf = (id) => rows.get(id);
  assert.equal(okf("okf-requirements").status, "failed");
  const req = problems(okf("okf-requirements")), arch = problems(okf("okf-architecture"));
  assert.ok(req.split("\n").some((p) => p.includes("UC-001") && p.includes("sequential")));
  assert.ok(req.split("\n").some((p) => p.includes("notes.md") && p.includes("no front matter")));
  assert.ok(req.split("\n").some((p) => p.includes("index.md") && p.includes("populated front matter")));
  assert.ok(!req.split("\n").some((p) => p.includes("clerk.md")), "a role is a concept type");
  assert.ok(arch.split("\n").some((p) => p.includes("missing.md") && p.includes("does not resolve")));
  assert.ok(arch.split("\n").some((p) => p.includes("Weird.md") && p.includes("lowercase-kebab-case")));
  assert.ok(!arch.split("\n").some((p) => p.includes("overview.md:") && p.includes("concept type")), "architecture is defined by metamodel/architecture/README.md");
  assert.equal(okf("okf-design").status, "missing", "no design Specs yet");
});
