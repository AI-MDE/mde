import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeRequirements } from "../../cli/requirements-check.mjs";
import { analyzeArchitecture } from "../../cli/architecture-check.mjs";
import { analyzeSource } from "../../cli/source-checks.mjs";

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-checks-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2));
  }
  return root;
}
const byId = (results) => Object.fromEntries(results.map((r) => [r.id, r]));
const problems = (r) => r.problems.map((p) => p.problem).join("\n");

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

test("requirements: a well-formed set of Specs agrees on every check", () => {
  const r = analyzeRequirements({ project: project(CLEAN) });
  assert.deepEqual(r.filter((x) => x.status !== "passed").map((x) => `${x.id}: ${x.detail}`), []);
});

test("requirements: each check finds what it is for", () => {
  const r = byId(analyzeRequirements({ project: project({
    ...CLEAN,
    "specs/requirements/domain.md": "---\ntype: domain\n---\n\n## Purpose\n\nNot yet described.\n",
    "specs/requirements/roles/auditor.md": "---\ntype: role\nid: auditor\n---\n",
    "specs/requirements/capabilities/sales/roles/boss.md": "---\ntype: role\n---\n",
    "specs/requirements/rules/orphan.md": "---\ntype: business-rule\ntitle: Orphan\n---\n",
    "specs/requirements/capabilities/sales/overview.md": "---\ntype: capability\n---\n\n## ABEs\n\nNone listed. See [missing](nowhere.md).\n",
    "specs/requirements/capabilities/sales/order/order.md": ORDER().replace("| status | enum | Yes | Draft, Submitted |", "| status | money | Yes | x |").replace("| 0..* | composition", "| many | composition").replace("- Draft → Submitted: Submit", "- Draft → Shipped: Submit").replace("| id | uuid | Yes | key |\n", ""),
    "specs/requirements/capabilities/sales/order/line.md": LINE.replace("**Display label:** product\n\n", ""),
    "specs/requirements/capabilities/sales/use-cases/take-order.md": "---\ntype: use-case\ntitle: Take order\n---\n\n## Actors\n\n- [Ghost](../ghost.md)\n\n## Invoked Entity Operations\n\n- [Order](../order/order.md) — Create, Ship\n",
  }) }));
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
  assert.match(problems(r.capabilities), /no `## ABEs` section|does not list its own ABE `order`/);
  assert.match(problems(r.domain), /`## Purpose` is not written yet/);
});

test("architecture: the stack, the Targets, placeholders, and empty decisions", () => {
  const ok = analyzeArchitecture({ project: project({ "specs/architecture/overview.md": "---\ntype: architecture\nstack: nest-carbon\ntargets: [architecture, api]\n---\n\n## Layers\n\nPage, API, service, repository.\n" }) });
  assert.deepEqual(ok.map((x) => x.status), ["passed", "passed"]);
  const r = byId(analyzeArchitecture({ project: project({ "specs/architecture/overview.md": "---\ntype: architecture\nstack: cobol-mainframe\ntargets: [architecture, telepathy]\n---\n\n## Layers\n\nTBD\n\n## Hosting\n\n" }) }));
  assert.match(problems(r["architecture-overview"]), /`cobol-mainframe`, which is not a stack of the Method/);
  assert.match(problems(r["architecture-overview"]), /the Target `telepathy`, which the Method does not have/);
  assert.match(problems(r["architecture-overview"]), /left as a placeholder/);
  assert.match(problems(r["architecture-decisions"]), /Hosting|empty heading/);
});

test("source: layers, logging, placeholders, scripts, start, base path, configuration, readiness, imports", () => {
  const r = byId(analyzeSource({ project: project({
    "package.json": { name: "shop", scripts: { "mde:build": "node build.mjs", "mde:test": "echo ok", "mde:start": "node start.mjs && npm run db:reset" } },
    ".env": "API_PORT=3456\nSECRET_KEY=x\n",
    ".env.example": "API_PORT=3456\n",
    "specs/requirements/capabilities/sales/overview.md": "---\ntype: capability\n---\n",
    "app/backend/package.json": { dependencies: { pg: "8" } },
    "app/backend/src/orders.controller.ts": "import { Pool } from 'pg';\nimport express from 'express';\nconsole.log('x');\n// TODO: finish\nfetch('/api/orders');\napp.listen({ port: 3456 });\n",
    "evidence/tests/logs/start.log": "command start\nexit 1\n",
  }) }));
  assert.match(problems(r["slices-and-layers"]), /no source folder for the capability `sales`/);
  assert.match(problems(r["slices-and-layers"]), /a route reaches the database/);
  assert.match(problems(r.logging), /no shared logger module/);
  assert.match(problems(r.logging), /1 console call/);
  assert.match(problems(r["no-placeholders"]), /TODO: finish/);
  assert.match(problems(r["runtime-scripts"]), /no `mde:install` script/);
  assert.match(problems(r["runtime-scripts"]), /`mde:test` does nothing/);
  assert.match(problems(r["runtime-scripts"]), /`mde:start` runs a destructive reset/);
  assert.match(problems(r["start-and-health"]), /the last start ended with exit 1/);
  assert.match(problems(r["base-path"]), /a hard-coded `\/api` path/);
  assert.match(problems(r.configuration), /`SECRET_KEY` is not listed in \.env\.example/);
  assert.match(problems(r.configuration), /port 3456 \(API_PORT\) written in source/);
  assert.match(problems(r["readiness-logs"]), /env-check\.log/);
  assert.match(problems(r["imports-declared"]), /imports `express`, which no package\.json declares/);
  assert.equal(r["operation-markers"].status, "skipped", "traceability off: not applicable, never passed");
});

test("every row the checks measure is defined by a Target of the Method, with its title and what it proves", async () => {
  const { evidenceRows } = await import("../../cli/evidence-outline.mjs");
  const { REQUIREMENTS_ROWS } = await import("../../cli/requirements-check.mjs");
  const { ARCHITECTURE_ROWS } = await import("../../cli/architecture-check.mjs");
  const { SOURCE_ROWS } = await import("../../cli/source-checks.mjs");
  const { OKF_ROWS } = await import("../../cli/okf-check.mjs");
  const rows = evidenceRows(os.tmpdir());
  const measured = [...REQUIREMENTS_ROWS, ...ARCHITECTURE_ROWS, ...SOURCE_ROWS, ...Object.keys(OKF_ROWS), "architecture-diagrams", "navigation-diagram", "physical-data-model", "build", "tests", "api-built", "api-tested", "backend-exercised", "page-set", "pages-built", "specs-on-pages", "server-source", "pages-tested", "page-operations", "screenshots", "frontend-exercised", "design", "features", "use-cases", "scenarios", "migrations", "seed-data", "schema", "storage-tested", "reuse", "diagrams", "documentation", "architecture", "suite", "audit"];
  const undefinedRows = measured.filter((id) => !rows.get(id)?.title || !rows.get(id)?.proves || !rows.get(id)?.target);
  assert.deepEqual(undefinedRows, [], "a row the tools write is defined in a Target's ## Evidence table");
});

test("slices and layers: a capability folder holding only a placeholder is not its slice", () => {
  const base = {
    "specs/requirements/capabilities/sales/order/order.md": "---\ntype: entity\ntitle: Order\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | key |\n",
    "app/backend/package.json": { dependencies: {} },
  };
  const placeholder = analyzeSource({ project: project({ ...base, "app/backend/src/sales/index.mjs": "export const capability='sales';\n" }) }).find((r) => r.id === "slices-and-layers");
  assert.match(problems(placeholder), /no route in the capability `sales`/);
  assert.match(problems(placeholder), /no repository in the capability `sales`/);
  const body = (kind) => `// ${kind}\nexport class Order${kind} {\n  constructor(db) { this.db = db; }\n  async create(order) { return this.next.create(order); }\n  async update(order) { return this.next.update(order); }\n  async read(id) { return this.next.read(id); }\n}\n`;
  const real = analyzeSource({ project: project({ ...base,
    "app/backend/src/sales/order.routes.mjs": body("Routes"), "app/backend/src/sales/order.service.mjs": body("Service"), "app/backend/src/sales/order.repository.mjs": body("Repository"),
  }) }).find((r) => r.id === "slices-and-layers");
  assert.equal(real.status, "passed", problems(real));
});
