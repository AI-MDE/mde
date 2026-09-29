// End-to-end tests (real HTTP against a real server, see e2e.test.js's own header) for this
// session's ConceptScanner-based rewrite: Types/Tags/Graph discovering ALL declared concept types
// (not a fixed entity/use-case/page allowlist), Graph/Details-panel links built from real
// markdown-link scrapes and JSON attribute/relationship reference specs (not runtime's
// entities/useCases Maps), the built-in workbench.json views fallback, and the safe-path.ts
// leading-slash fix. Each test drives the actual composition root (buildContext + dispatch.ts),
// not a service class in isolation, since several of these bugs were specifically about data
// never reaching the service (a hardcoded type list, a stale ./  prefix) rather than the service's
// own logic being wrong.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestApp, startTestServer } from "./support/test-server.js";
import { knowledgeRoot, repositoryRoot } from "../../paths.mjs";

async function getJson(baseUrl, path) {
  const res = await fetch(baseUrl + path);
  return { status: res.status, body: await res.json() };
}

// A frontmatter'd .md concept file — the shape ConceptScanner.readDeclaredType expects for a
// Markdown-authored artifact (see markdown.js's splitFrontmatter: string-keyed, no real YAML).
function mdConcept({ type, title, tags, body = "" }) {
  const lines = ["---", `type: ${type}`, `title: ${title}`];
  if (tags) lines.push(`tags: ${tags}`);
  lines.push("---", "", body);
  return lines.join("\n");
}

test("Types view discovers a concept type with no allowlist entry (e.g. \"role\"), not just entity/use-case/page", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/roles/manager.md", mdConcept({ type: "role", title: "Manager", body: "A person who manages a team." }));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/concept-types");
    assert.equal(result.status, 200);
    const roleGroup = result.body.groups.find((g) => g.type === "role");
    assert.ok(roleGroup, "a \"role\" group must appear even though it's not in any hardcoded type list");
    assert.deepEqual(roleGroup.items.map((i) => i.title), ["Manager"]);
    // Still finds the fixture's own JSON entity too — this isn't an either/or with the existing
    // JSON-authored path, both must work together.
    const entityGroup = result.body.groups.find((g) => g.type === "entity");
    assert.ok(entityGroup.items.some((i) => i.title === "Widget"));
  } finally { await server.close(); app.cleanup(); }
});

test("Types view never surfaces package.json's own \"type\" field (module/commonjs) as a bogus concept type", async () => {
  const app = makeTestApp();
  app.write("package.json", JSON.stringify({ name: "fixture-app", type: "module" }));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/concept-types");
    assert.equal(result.status, 200);
    assert.ok(!result.body.groups.some((g) => g.type === "module"), "package.json's \"type\":\"module\" is Node's module system, not a concept declaration");
  } finally { await server.close(); app.cleanup(); }
});

test("Graph builds a real edge from a Markdown entity's own [text](path) relationship link", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/entities/project.md", mdConcept({ type: "entity", title: "Project", body: "A client engagement." }));
  app.write("specs/requirements/entities/assignment.md", mdConcept({
    type: "entity", title: "Assignment",
    body: "## Relationships\n\n- project: exactly one [Project](project.md).\n",
  }));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/concept-graph");
    assert.equal(result.status, 200);
    const assignmentNode = result.body.nodes.find((n) => n.title === "Assignment");
    const projectNode = result.body.nodes.find((n) => n.title === "Project");
    assert.ok(assignmentNode && projectNode);
    assert.ok(
      result.body.edges.some((e) => e.from === assignmentNode.id && e.to === projectNode.id),
      "a real markdown link between two concept documents must become a graph edge",
    );
  } finally { await server.close(); app.cleanup(); }
});

test("Graph builds a real edge from a JSON entity's own reference attribute (by entity name, resolved to a path)", async () => {
  const app = makeTestApp();
  // The fixture's own Widget entity has no references; add one that points at it by name, the way
  // a real {"type":"reference","entity":"Widget"} attribute spec does.
  app.write("specs/requirements/entities/gadget.json", JSON.stringify({
    type: "entity", name: "Gadget", key: "id",
    attributes: {
      id: { type: "uuid", generated: true },
      widget: { type: "reference", entity: "Widget", required: true },
    },
  }));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/concept-graph");
    assert.equal(result.status, 200);
    const gadgetNode = result.body.nodes.find((n) => n.title === "Gadget");
    const widgetNode = result.body.nodes.find((n) => n.title === "Widget");
    assert.ok(gadgetNode && widgetNode);
    assert.ok(
      result.body.edges.some((e) => e.from === gadgetNode.id && e.to === widgetNode.id),
      "a JSON entity's reference-typed attribute (naming its target by entity NAME) must resolve to a real graph edge",
    );
  } finally { await server.close(); app.cleanup(); }
});

test("Details panel's \"Referenced by\" lists every OTHER concept document that links to this one, grouped by type", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/entities/employee.md", mdConcept({ type: "entity", title: "Employee", body: "A person." }));
  app.write("specs/requirements/entities/assignment.md", mdConcept({
    type: "entity", title: "Assignment",
    body: "- employee: exactly one [Employee](employee.md).\n",
  }));
  app.write("specs/requirements/capabilities/workforce.md", mdConcept({
    type: "capability", title: "Workforce",
    body: "Manages [Employee](../entities/employee.md) records.\n",
  }));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/file-details?path=" + encodeURIComponent("specs/requirements/entities/employee.md"));
    assert.equal(result.status, 200);
    assert.ok(result.body.referencedBy.entity?.some((r) => r.title === "Assignment"));
    assert.ok(result.body.referencedBy.capability?.some((r) => r.title === "Workforce"), "referencedBy must include a non-entity concept type, not just entities");
  } finally { await server.close(); app.cleanup(); }
});

test("Details panel's \"Derives from\" (GET /api/references) lists this document's own outgoing links, deduplicated", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/entities/employee.md", mdConcept({ type: "entity", title: "Employee", body: "A person." }));
  app.write("specs/requirements/entities/employee-skill.md", mdConcept({
    type: "entity", title: "Employee Skill",
    // Links to Employee TWICE under two different relationship fields — must collapse to one row.
    body: "- employee: exactly one [Employee](employee.md).\n- validatedBy: zero or one [Employee](employee.md).\n",
  }));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/references?path=" + encodeURIComponent("specs/requirements/entities/employee-skill.md"));
    assert.equal(result.status, 200);
    const employeeHits = result.body.derivesFrom.filter((r) => r.title === "Employee");
    assert.equal(employeeHits.length, 1, "linking to the same target twice must produce one derivesFrom row, not two");
  } finally { await server.close(); app.cleanup(); }
});

test("GET /api/file resolves a leading-slash path as relative to the app folder, not the OS drive root", async () => {
  const app = makeTestApp();
  app.write("specs/notes.md", "# Notes\n\nSome content.\n");
  const server = await startTestServer(app.appDir);
  try {
    // Regression test: path.resolve(appConfigDir, "/specs/notes.md") on Windows discards
    // appConfigDir and jumps to the drive root (safe-path.ts's own header explains why) —
    // this must still resolve inside the app folder, not 400 as an escape attempt.
    const result = await getJson(server.baseUrl, "/api/file?path=" + encodeURIComponent("/specs/notes.md"));
    assert.equal(result.status, 200);
    assert.match(result.body.html, /Some content\./);
  } finally { await server.close(); app.cleanup(); }
});

test("GET /api/file still refuses a real traversal attempt (../.. escaping the allowed roots)", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    // Enough "../" segments to leave any plausible allowed root (repo root or the app's own
    // folder) land on a real OS path (so a 404 "not found" can't masquerade as this check having
    // passed) that is NOT the leading-slash fixture's own file — the safe-path.ts containment
    // check must reject it with 400 before ever touching the filesystem.
    const result = await getJson(server.baseUrl, "/api/file?path=" + encodeURIComponent("../".repeat(20) + "Windows/win.ini"));
    assert.equal(result.status, 400);
  } finally { await server.close(); app.cleanup(); }
});

// Regression test for the real, reported bug: repositoryRoot (paths.mjs) was silently narrowed to
// packageRoot by a CONCEPTS.md sentinel check that could never pass, so a project's OWN mde.json
// pointing a cross-project reference (e.g. method: "../../mde/method") outside its own appConfigDir
// but still inside the real workspace 400'd as if it were a traversal attempt. Every OTHER test in
// this file goes through startTestServer, whose REPO_ROOT now IS the real paths.mjs repositoryRoot
// (see test-server.js's own header) — this test additionally proves that real value is wide enough
// to reach a genuine sibling folder outside the fixture's own appConfigDir, the exact scenario that
// broke, not just that some root value was passed.
test("GET /api/file resolves a real cross-project reference outside the app's own folder but inside repositoryRoot (e.g. a shared method/ folder)", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    const target = path.join(knowledgeRoot, "method", "README.md");
    assert.ok(fs.existsSync(target), `fixture assumption: ${target} must exist for this test to mean anything`);
    const relFromApp = path.relative(app.appDir, target).split(path.sep).join("/");
    assert.ok(relFromApp.startsWith(".."), "the whole point: this reference must reach OUTSIDE the app's own folder");
    const rel = path.relative(repositoryRoot, target);
    assert.ok(rel && !rel.startsWith(".."), "fixture assumption: the target must actually be inside repositoryRoot, or this test can't distinguish the fix from a broader bug");
    const result = await getJson(server.baseUrl, "/api/file?path=" + encodeURIComponent(relFromApp));
    assert.equal(result.status, 200, `expected the cross-project reference to resolve; got ${result.status}: ${JSON.stringify(result.body)}`);
  } finally { await server.close(); app.cleanup(); }
});

test("/api/tree's \"views\" includes the Workbench's own built-in views (Requirements/Design/Architecture/Work) even with no project workbench.json views declared", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/tree");
    assert.equal(result.status, 200);
    assert.ok(result.body.views["specs/requirements"], "built-in Requirements view must be present by default");
    assert.ok(result.body.views["specs/requirements"].endsWith("requirements.md"));
  } finally { await server.close(); app.cleanup(); }
});

test("a project's own workbench.json \"views\" entry overrides the built-in default for the same folder path", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/overview.md", "# Our Own Requirements Overview\n");
  const configPath = path.join(app.appDir, "workbench.json");
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  config.views = { "specs/requirements": "specs/requirements/overview.md" };
  app.write("workbench.json", JSON.stringify(config, null, 2));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/tree");
    assert.equal(result.status, 200);
    assert.equal(result.body.views["specs/requirements"], "specs/requirements/overview.md");
  } finally { await server.close(); app.cleanup(); }
});
