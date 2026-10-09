import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readEntity, specProblems, schemaProblems, checkSchema } from "../../cli/schema-check.mjs";

function entityFile(dir, name, attributes, storageView) {
  const file = path.join(dir, `${name}.md`);
  fs.writeFileSync(file, [
    "---", "type: entity", `title: ${name}`, "---", "", `# ${name}`, "", "## Attributes", "",
    "| Attribute | Type | Required | Description |", "|---|---|---|---|",
    ...attributes.map((a) => `| ${a} | string | Yes | ${a} |`), "",
    ...(storageView ? ["## Storage View", "", ...storageView, ""] : []),
  ].join("\n"));
  return file;
}
const view = (table, rows) => [`Table: \`${table}\``, "", "| Column | Attribute | Type | Constraints |", "|---|---|---|---|", ...rows.map(([c, a]) => `| ${c} | ${a} | TEXT | |`)];

test("an entity whose Storage View maps every attribute to one column agrees", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "schema-"));
  const e = readEntity(entityFile(dir, "employee", ["id", "hireDate", "client"], view("employees", [["id", "key"], ["hire_date", "hireDate"], ["client_id", "foreign key: client"], ["created_at", "audit"]])));
  assert.equal(e.storageView.table, "employees");
  assert.deepEqual(specProblems(e), []);
});

test("spec drift is reported: a missing column, a column for no attribute, an attribute stored twice, no Attribute column, no Storage View", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "schema-"));
  const drift = readEntity(entityFile(dir, "assignment", ["projectRole", "employmentType", "startDate"], view("assignments", [["role_on_project", "roleOnProject"], ["start_date", "startDate"], ["begin_date", "startDate"]])));
  assert.deepEqual(specProblems(drift).sort(), [
    "attribute `employmentType` has no column",
    "attribute `projectRole` has no column",
    "attribute `startDate` is stored in 2 columns (`start_date`, `begin_date`)",
    "column `role_on_project` names `roleOnProject`, which is not an attribute or a marker (key, foreign key, audit, version, feature: <name>)",
  ]);
  const old = readEntity(entityFile(dir, "client", ["name"], ["Table: `clients`", "", "| Column | Type |", "|---|---|", "| name | TEXT |"]));
  assert.match(specProblems(old).join(), /no `Attribute` column/);
  assert.deepEqual(specProblems(readEntity(entityFile(dir, "skill", ["name"], null))), ["no `## Storage View` section"]);
});

test("schema drift is reported against the real columns of each table", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "schema-"));
  const e = readEntity(entityFile(dir, "employee", ["hireDate"], view("employees", [["id", "key"], ["hire_date", "hireDate"]])));
  assert.deepEqual(schemaProblems(e, new Map([["employees", new Set(["id", "hire_date"])]])), []);
  assert.deepEqual(schemaProblems(e, new Map([["employees", new Set(["id", "start_date"])]])), [
    "column `hire_date` is in the Storage View but not in the database",
    "column `start_date` is in the database but not in the Storage View",
  ]);
  assert.deepEqual(schemaProblems(e, new Map()), ["table `employees` does not exist in the database"]);
});

test("checkSchema writes its report and checks the spec alone when no database is configured", async () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "schema-app-"));
  const dir = path.join(project, "specs", "requirements", "entities");
  fs.mkdirSync(dir, { recursive: true });
  entityFile(dir, "employee", ["hireDate"], view("employees", [["id", "key"], ["hire_date", "hireDate"]]));
  const saved = { DATABASE_URL: process.env.DATABASE_URL, DB_HOST: process.env.DB_HOST, PGHOST: process.env.PGHOST };
  delete process.env.DATABASE_URL; delete process.env.DB_HOST; delete process.env.PGHOST;
  try {
    const report = path.join(project, "evidence", "schema", "report.md");
    const r = await checkSchema({ project, manifest: { specs: "./specs", app: "./app" }, reportFile: report });
    assert.equal(r.status, "passed");
    assert.match(r.detail, /1 entities agree \(spec only; database not checked\)/);
    assert.match(fs.readFileSync(report, "utf8"), /not checked: no database settings/);
  } finally { for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v; }
});

// The schema check finds entities in their ABE folders as well as in requirements/entities/.
test("checkSchema reads the entities in ABE folders too", async () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "schema-abe-"));
  const legacy = path.join(project, "specs", "requirements", "entities");
  const abe = path.join(project, "specs", "requirements", "capabilities", "staffing", "employee");
  const useCases = path.join(project, "specs", "requirements", "capabilities", "staffing", "use-cases");
  for (const d of [legacy, abe, useCases]) fs.mkdirSync(d, { recursive: true });
  entityFile(legacy, "client", ["name"], view("clients", [["id", "key"], ["name", "name"]]));
  entityFile(abe, "employee", ["hireDate"], view("employees", [["id", "key"], ["hire_date", "hireDate"]]));
  fs.writeFileSync(path.join(useCases, "hire.md"), "---\ntype: use-case\n---\n# Hire\n");
  const saved = { DATABASE_URL: process.env.DATABASE_URL, DB_HOST: process.env.DB_HOST, PGHOST: process.env.PGHOST };
  delete process.env.DATABASE_URL; delete process.env.DB_HOST; delete process.env.PGHOST;
  try {
    const r = await checkSchema({ project, manifest: { specs: "./specs", app: "./app" }, reportFile: path.join(project, "evidence", "schema", "report.md") });
    assert.match(r.detail, /2 entities agree/);
  } finally { for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v; }
});

// A column an aspect needs (a position for `ordering`, a deletion marker for `softDelete`) says
// so with `feature: <id>`, and agrees.
test("a column marked `feature: <id>` stores no attribute and agrees", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "schema-aspect-"));
  const file = entityFile(dir, "line", ["sku"], view("lines", [["id", "key"], ["sku", "sku"], ["position", "feature: ordering"], ["deleted_at", "feature: soft-delete"]]));
  assert.deepEqual(specProblems(readEntity(file)), []);
});

test("the Storage View is read from the entity's design file (its path under specs/design/), else from the spec", async () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "schema-design-"));
  const abe = path.join(project, "specs", "requirements", "capabilities", "sales", "order");
  fs.mkdirSync(abe, { recursive: true });
  entityFile(abe, "order", ["id", "total"], view("orders_in_spec", [["id", "key"], ["total", "total"]]));
  const designDir = path.join(project, "specs", "design", "capabilities", "sales", "order");
  fs.mkdirSync(designDir, { recursive: true });
  fs.writeFileSync(path.join(designDir, "order.md"), ["---", "type: entity-design", "title: Order design", "---", "", "## Storage View", "", ...view("orders", [["id", "key"]]), ""].join("\n"));
  const reportFile = path.join(project, "evidence", "schema", "report.md");
  const result = await checkSchema({ project, manifest: {}, reportFile });
  const report = fs.readFileSync(reportFile, "utf8");
  assert.match(report, /`orders`/, "the design file's Storage View wins");
  assert.match(report, /attribute `total` has no column/);
  assert.equal(result.status, "failed");
});
