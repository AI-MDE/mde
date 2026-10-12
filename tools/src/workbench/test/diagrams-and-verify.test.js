// `mde render-diagrams`, `mde verify`, and the Workbench's display of diagram pages (Markdown
// images resolved beside the document, and a Docs section in the default navigation).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { renderDiagrams } from "../../cli/render-diagrams.mjs";
import { verify, findScriptsDir } from "../../cli/verify.mjs";
import { evidenceUnchanged } from "../../cli/evidence-fingerprint.mjs";
import { createApp } from "../../cli/app-scaffold.mjs";
import { packageRoot } from "../../paths.mjs";
import { markdownToHtml } from "../public/workbench/markdown.js";
import { startTestServer } from "./support/test-server.js";

const scratch = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const write = (root, rel, text) => { const f = path.join(root, ...rel.split("/")); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const DOT = 'digraph erd { Employee -> Assignment [label="has"]; }';

test("render-diagrams renders each .dot to an .svg beside it, and --check reports missing and stale ones", async () => {
  const project = scratch("mde-diagrams-");
  write(project, "docs/diagrams/erd.dot", DOT);
  write(project, "node_modules/x/ignored.dot", DOT);

  const check1 = await renderDiagrams({ project, check: true });
  assert.equal(check1.ok, false);
  assert.deepEqual(check1.diagrams.map((d) => [d.svg, d.status]), [["docs/diagrams/erd.svg", "missing"]], "node_modules is skipped");
  assert.equal(fs.existsSync(path.join(project, "docs/diagrams/erd.svg")), false, "--check writes nothing");

  const rendered = await renderDiagrams({ project });
  assert.equal(rendered.ok, true);
  const svg = fs.readFileSync(path.join(project, "docs/diagrams/erd.svg"), "utf8");
  assert.match(svg, /<svg/);
  assert.match(svg, /Employee/);
  assert.equal((await renderDiagrams({ project, check: true })).diagrams[0].status, "current");

  write(project, "docs/diagrams/erd.dot", 'digraph erd { Employee -> Skill [label="holds"]; }');
  assert.equal((await renderDiagrams({ project, check: true })).diagrams[0].status, "stale");
});

test("render-diagrams reports a DOT syntax error as failed instead of writing an SVG", async () => {
  const project = scratch("mde-diagrams-bad-");
  write(project, "docs/diagrams/broken.dot", "digraph { a -> ");
  const result = await renderDiagrams({ project });
  assert.equal(result.ok, false);
  assert.equal(result.diagrams[0].status, "failed");
  assert.equal(fs.existsSync(path.join(project, "docs/diagrams/broken.svg")), false);
});

function app(scripts, where = ".") {
  const project = scratch("mde-verify-");
  write(project, "mde.json", JSON.stringify({ type: "mde", specs: "./specs", app: "./app", work: "./work", method: "./method" }));
  if (scripts) write(project, `${where === "." ? "" : `${where}/`}package.json`, JSON.stringify({ name: "x", private: true, scripts }));
  return project;
}

test("verify runs mde:build and mde:test and writes the Test Report and Evidence Package into evidence/", async () => {
  const project = app({ "mde:build": "node -e \"console.log('built ok')\"", "mde:test": "node -e \"console.log('2 passing'); process.exit(1)\"" });
  const result = await verify({ project });
  assert.equal(result.ok, false, "a failing test suite is not a pass");
  // The checks that count (an area's summary, and all the diagrams together, are shown, not counted: their rows are).
  const byCheck = Object.fromEntries(result.checks.filter((c) => !c.summary).map((c) => [c.check, c.status]));
  assert.deepEqual(byCheck, { "mde:build": "passed", "mde:test": "failed", design: "passed", features: "passed", reuse: "passed", schema: "passed", scenarios: "passed", "use-cases": "passed" }, "an app without entities or pages passes every conformance check");

  const buildLog = fs.readFileSync(path.join(project, "evidence/tests/logs/build.log"));
  assert.notEqual(buildLog[0], 0xff, "no UTF-16 BOM");
  assert.match(buildLog.toString("utf8"), /built ok/);
  assert.match(buildLog.toString("utf8"), /# exit: 0/);
  assert.match(fs.readFileSync(path.join(project, "evidence/tests/logs/test.log"), "utf8"), /# exit: 1/);

  const report = fs.readFileSync(path.join(project, result.reportPath), "utf8");
  assert.equal(result.reportPath, "evidence/tests/mde-test.md");
  assert.match(report, /^# Test report/, "a detail carries no provenance of its own");
  assert.match(report, /not passed/);
  assert.match(report, /\[test\.log\]\(logs\/test\.log\)/);

  const pkg = fs.readFileSync(path.join(project, result.summaryPath), "utf8");
  assert.equal(result.summaryPath, "evidence/README.md");
  assert.equal(result.verdict, "Failed");
  assert.match(pkg, /^---\ntype: evidence-package\ncommit: \S+\nproduced-by: mde verify \S+\nproduced-at: /, "only the package carries provenance, with the tools' version");
  assert.match(pkg, /\*\*Failed — not release-ready\.\*\*/);
  // One section per Target kept; with no architecture Targets recorded, every Target, kept by its needs.
  assert.match(pkg, /## Run the application\n\n\| Evidence \| Status \| Result \| What it proves \|/);
  assert.match(pkg, /\| \[Tests\]\(tests\/mde-test\.md\) · \[log\]\(tests\/logs\/test\.log\) \| ❌ Failed \| exit 1, [\d.]+s \| The application's own test suites pass \(mde:test\)\. \|/);
  assert.match(pkg, /\| \[API tested\]\(coverage\/api\.md\) \| ➖ Missing \| No requirements in the Specs yet \|/, "nothing to prove is missing, never passed");
  // No app/ folder: no user interface, no backend, no database; their Targets are not kept, and said so.
  assert.doesNotMatch(pkg, /^\| \[?Pages tested/m, "no Pages tested row (a Check may still name it)");
  assert.match(pkg, /Not kept for this Goal: [^\n]*Web UI \(needs ui\)/);
  // Each Check of a Target kept, on its own, with its witness; none passed without one, none not run counted as passed.
  assert.match(pkg, /\| Check \| Status \| Witness \| Claim \|/);
  assert.match(pkg, /\| `captured-command-output\/output-captured` \| ⏳ Not run \| — \|/, "no row measures it and no scenario proves it");
  // The same package, as data for the Workbench.
  const data = JSON.parse(fs.readFileSync(path.join(project, "evidence/package.json"), "utf8"));
  assert.equal(data.type, "evidence-package");
  assert.equal(data.verdict, "Failed");
  assert.deepEqual(data.groups.map((g) => g.name), ["Build and tests", "Built and tested", "Conformance", "Specs and source", "Audit"]);
  assert.ok(data.claims.length && data.claims.every((c) => c.state !== "passed" || c.witness), "every claim reported; a passed one with its witness");
  const tests = data.groups[0].items.find((i) => i.id === "tests");
  assert.deepEqual([tests.status, tests.report, tests.log], ["failed", "evidence/tests/mde-test.md", "evidence/tests/logs/test.log"]);
  // Fingerprinted: as written, the page and its data match; edited afterwards by hand, they don't.
  assert.equal(evidenceUnchanged(pkg, data), true);
  assert.equal(evidenceUnchanged(pkg.replace("Failed — not release-ready", "Passed"), data), false, "an edited page is told apart");
  assert.equal(evidenceUnchanged(pkg, { ...data, verdict: "Passed" }), false, "edited data is told apart");
});

test("the Evidence Package links the details that exist, reads coverage, and lists open findings from Work", async () => {
  const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
  write(project, "app/docs/user-guide.md", "# User guide\n");
  write(project, "app/docs/operations-guide.md", "# Operations guide\n");
  write(project, "evidence/coverage/raw/backend/coverage-summary.json", JSON.stringify({ total: { lines: { covered: 30, total: 97, pct: 30.93 }, branches: { covered: 1, total: 2, pct: 50 }, functions: { pct: 50 } } }));
  write(project, "evidence/schema/report.md", "# An old report\n"); // the layout before evidence/checks/
  write(project, "evidence/audit/architecture.md", "# Architecture audit\n");
  write(project, "evidence/audit/web-ui.md", "# Audit — web-ui\n\n**Summary:** 3 genuine · 1 fake · 0 not-exercised\n");
  write(project, "work/current/findings.md", [
    "# Findings", "",
    "| ID | Topic | Severity | Disposition |", "|---|---|---|---|",
    "| F-001 | Build | blocking | Resolved in current tree |",
    "| F-002 | Coverage | nonblocking | Measured; low |",
    "| F-003 | Title edit not shown | blocking | Open, undiagnosed |",
    "| F-004 | Old guide | nonblocking | Accepted by the user |", "",
  ].join("\n"));
  const result = await verify({ project });
  const pkg = fs.readFileSync(path.join(project, result.summaryPath), "utf8");
  // A bare app fails its development-setup rows; the open blocking finding is said with the verdict.
  assert.equal(result.verdict, "Failed");
  assert.match(pkg, /\*\*Failed — not release-ready\.\*\* Evidence failed; 1 blocking finding is open\./);
  assert.match(fs.readFileSync(path.join(project, "evidence/coverage/api.md"), "utf8"), /The tests exercised \*\*30\.93% of the backend's lines\*\*/, "the backend code the tests exercised, measured");
  assert.match(pkg, /\| \[Architecture audit\]\(audit\/architecture\.md\) \| 📄 Present \| Written audit \|/);
  assert.match(pkg, /\| \[web-ui\]\(audit\/web-ui\.md\) \| 3 \| 1 \| 0 \|/, "a second agent's audit report, counted from its summary line, in the Audit summary");
  assert.match(pkg, /\| \[Documentation\]\(\.\.\/app\/docs\/operations-guide\.md\) \| 📄 Present \| operations-guide, user-guide \|/, "the guides ship with the product, in the App area");
  assert.ok(!fs.existsSync(path.join(project, "evidence/schema")), "a report in the old layout is removed, not left stale");
  assert.match(pkg, /- \*\*Blocking\*\* \[F-003\]\(\.\.\/work\/current\/findings\.md#f-003\) — Title edit not shown \(Open, undiagnosed\)\n- \[F-002\]/, "open findings, blocking first, linked into Work");
  assert.doesNotMatch(pkg, /F-001\]|F-004\]/, "resolved and accepted findings are not listed as open");
  assert.match(pkg, /2 more resolved or accepted\. All findings: \[findings\]\(\.\.\/work\/current\/findings\.md\)\./);
});

test("verify skips tests when the build fails, and reports scripts that are not declared", async () => {
  const failing = await verify({ project: app({ "mde:build": "node -e \"process.exit(2)\"", "mde:test": "node -e \"0\"" }) });
  assert.deepEqual(failing.checks.slice(0, 2).map((c) => c.status), ["failed", "skipped"]);

  const none = await verify({ project: app(null) });
  assert.equal(none.ok, false);
  assert.deepEqual(none.checks.slice(0, 2).map((c) => c.status), ["missing", "missing"]);
});

test("verify finds the scripts at the project root first, then in the App area, and flags stale diagrams", async () => {
  const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" }, "app");
  assert.equal(findScriptsDir(project, { app: "./app" }).dir, path.join(project, "app"));
  write(project, "docs/diagrams/erd.dot", DOT);
  const result = await verify({ project });
  assert.equal(result.checks.find((c) => c.check === "diagrams-all").status, "failed", "an unrendered diagram fails verification");
  await renderDiagrams({ project });
  assert.equal((await verify({ project })).ok, true);
});

test("markdown images render as <img>, not as a link", () => {
  const html = markdownToHtml("![Entity relationships](erd.svg)");
  assert.match(html, /<img src="erd\.svg" alt="Entity relationships">/);
  assert.doesNotMatch(html, /<a href="erd\.svg"/);
});

test("the Workbench resolves a diagram page's images beside it and shows Docs in the navigation", async () => {
  const project = path.join(scratch("mde-docs-"), "app");
  assert.equal(createApp({ project, frameworkDir: packageRoot, name: "Docs", gitOptions: { mode: "none" } }).ok, true);
  write(project, "docs/diagrams/erd.dot", DOT);
  write(project, "docs/diagrams/erd.md", "# Entities\n\n![ERD](erd.svg)\n");
  await renderDiagrams({ project });
  const server = await startTestServer(project);
  try {
    const page = await (await fetch(`${server.baseUrl}/api/file?path=${encodeURIComponent("docs/diagrams/erd.md")}`)).json();
    const src = /<img src="([^"]+)"/.exec(page.html)?.[1]?.replace(/&amp;/g, "&");
    assert.ok(src?.startsWith("/api/file-raw?path=docs%2Fdiagrams%2Ferd.svg"), `image src resolved beside the page, got ${src}`);
    const image = await fetch(`${server.baseUrl}${src}`);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/svg+xml");

    const tree = JSON.stringify(await (await fetch(`${server.baseUrl}/api/tree`)).json());
    assert.match(tree, /"Docs"/, "a project with docs/ gets a Docs section");
    assert.match(tree, /"Evidence"/, "the Evidence area declared in mde.json gets an Evidence section");
  } finally { await server.close(); }
});

test("the Workbench reads workbench.json from the project root, and still reads an older one in the App area", async () => {
  const project = path.join(scratch("mde-settings-"), "app");
  assert.equal(createApp({ project, frameworkDir: packageRoot, name: "Settings", gitOptions: { mode: "none" } }).ok, true);
  const sections = async () => {
    const server = await startTestServer(project);
    try { return (await (await fetch(`${server.baseUrl}/api/tree`)).json()).tree.map((n) => n.label || n.name); }
    finally { await server.close(); }
  };
  write(project, "app/workbench.json", JSON.stringify({ navigation: { Legacy: "specs" } }));
  assert.deepEqual(await sections(), ["Legacy"]);
  write(project, "workbench.json", JSON.stringify({ navigation: { Root: "specs" } }));
  assert.deepEqual(await sections(), ["Root"], "the root file wins");
});

test("the navigation tree and search skip node_modules, configured exclude folders, and what the project's git ignores", async () => {
  const project = path.join(scratch("mde-exclude-"), "app");
  assert.equal(createApp({ project, frameworkDir: packageRoot, name: "Exclude", gitOptions: { mode: "none" } }).ok, true);
  write(project, "app/src/main.js", "");
  write(project, "app/node_modules/pkg/needle.js", "");
  write(project, "app/vendor/needle.js", "");
  write(project, "app/dist/needle.js", "");
  write(project, ".gitignore", "app/dist/\n");
  write(project, "workbench.json", JSON.stringify({ navigation: { App: "app" }, exclude: ["vendor"] }));
  execFileSync("git", ["init", "-q"], { cwd: project });
  const server = await startTestServer(project);
  try {
    const tree = await (await fetch(`${server.baseUrl}/api/tree`)).json();
    assert.deepEqual(tree.tree[0].folders.map((f) => f.name), ["src"], "node_modules (built-in), vendor (configured), dist (git-ignored) are skipped");
    const found = await (await fetch(`${server.baseUrl}/api/search?q=needle`)).json();
    assert.deepEqual(found.results || found, [], "search skips them too");
  } finally { await server.close(); }
});

test("an HTML page is shown rendered in a sandboxed frame, and its relative assets load beside it", async () => {
  const project = path.join(scratch("mde-html-"), "app");
  assert.equal(createApp({ project, frameworkDir: packageRoot, name: "Html", gitOptions: { mode: "none" } }).ok, true);
  write(project, "evidence/coverage/index.html", '<html><head><link rel="stylesheet" href="style.css"></head><body><h1>Coverage</h1></body></html>');
  write(project, "evidence/coverage/style.css", "h1 { color: green }");
  write(project, ".env", "SECRET=1");
  const server = await startTestServer(project);
  try {
    const page = await (await fetch(`${server.baseUrl}/api/file?path=${encodeURIComponent("evidence/coverage/index.html")}`)).json();
    assert.equal(page.mode, "html");
    assert.doesNotMatch(page.html, /&lt;h1&gt;/, "not shown as source");
    const src = /<iframe [^>]*src="([^"]+)"/.exec(page.html)?.[1]?.replace(/&amp;/g, "&");
    assert.match(page.html, /<iframe [^>]*sandbox="allow-scripts allow-forms allow-popups"/);
    assert.ok(src?.startsWith("/view/") && src.endsWith("/evidence/coverage/index.html"), `frame src is a path-based view URL, got ${src}`);

    const html = await fetch(server.baseUrl + src);
    assert.equal(html.status, 200);
    assert.match(html.headers.get("content-type"), /^text\/html/);
    assert.match(html.headers.get("content-security-policy"), /^sandbox allow-scripts/, "the page never runs with the Workbench's origin");
    assert.match(await html.text(), /<h1>Coverage<\/h1>/);
    const css = await fetch(server.baseUrl + new URL("style.css", "http://x" + src).pathname);
    assert.equal(css.status, 200, "a relative asset resolves beside the page");
    assert.match(css.headers.get("content-type"), /^text\/css/);

    const token = src.split("/")[2];
    assert.equal((await fetch(`${server.baseUrl}/view/${token}/.env`)).status, 404, "dot-files are never served");
    assert.equal((await fetch(`${server.baseUrl}/view/${token}/mde.json`)).status, 200, "web types only — JSON is one");
    assert.equal((await fetch(`${server.baseUrl}/view/${token}/%2E%2E/x.html`)).status, 404, "no escaping the project");
  } finally { await server.close(); }
});

test("a spec's header links to its type definition in the Meta-model's area folder", async () => {
  const project = path.join(scratch("mde-header-"), "app");
  assert.equal(createApp({ project, frameworkDir: packageRoot, name: "Header", gitOptions: { mode: "none" } }).ok, true);
  write(project, "specs/requirements/entities/widget.md", "---\ntype: entity\ntitle: Widget\n---\n\n# Widget\n");
  const server = await startTestServer(project);
  try {
    const page = await (await fetch(`${server.baseUrl}/api/file?path=${encodeURIComponent("specs/requirements/entities/widget.md")}`)).json();
    const link = /class="spec-header-icon-type" href="[^"]*" data-workbench-file="([^"]+)"/.exec(page.specHeaderHtml || page.html)?.[1];
    assert.ok(link?.endsWith("method/metamodel/requirements/entity.md"), `header links to the definition in its folder, got ${link}`);
    assert.ok(fs.existsSync(path.resolve(project, link)), "and that definition exists");
  } finally { await server.close(); }
});

test("an application with a user interface fails verify when no page or page operation is tested in the browser, with screenshots", async () => {
  const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
  write(project, "app/frontend/index.html", "<html></html>");
  const result = await verify({ project });
  assert.equal(result.ok, true, "the checks themselves pass");
  assert.equal(result.verdict, "Failed", "but pages nobody tested in the browser fail the run");
  assert.equal(result.code, 1);
  const data = JSON.parse(fs.readFileSync(path.join(project, "evidence/package.json"), "utf8"));
  const items = Object.fromEntries(data.groups.flatMap((g) => g.items).map((i) => [i.id, i.status]));
  assert.equal(items["pages-tested"], "failed");
  assert.equal(items["page-operations"], "failed");
  assert.equal(items.screenshots, "failed", "no browser scenario left screenshots");
  assert.match(data.summary, /Failed: .*Pages tested/);
});

test("without a user interface, the page items are not held to the browser, and no Screenshots item is shown", async () => {
  const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
  const result = await verify({ project });
  const data = JSON.parse(fs.readFileSync(path.join(project, "evidence/package.json"), "utf8"));
  const items = Object.fromEntries(data.groups.flatMap((g) => g.items).map((i) => [i.id, i.status]));
  assert.notEqual(items["pages-tested"], "failed");
  assert.equal(items.screenshots, undefined);
  assert.notEqual(result.verdict, "Passed", "items short of what is wanted (no requirements, no guides) keep it from passing");
});

test("a test report naming a feature file that doesn't exist fails Scenarios, and says so, instead of counting nothing in silence", async () => {
  const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
  write(project, "app/tests/e2e/e2e.feature", "Feature: E2E\n  Scenario: Add a customer\n    Given the app is running\n");
  // The report still names the feature's old location.
  write(project, "evidence/tests/raw/e2e.json", JSON.stringify([{ uri: "tests/features/e2e.feature", elements: [{ type: "scenario", line: 2, steps: [{ line: 3, result: { status: "passed" } }] }, { type: "scenario", line: 5, steps: [] }] }]));
  const result = await verify({ project });
  const scenarios = result.checks.find((c) => c.check === "scenarios");
  assert.equal(scenarios.status, "failed");
  assert.match(scenarios.detail, /^e2e\.json names tests\/features\/e2e\.feature, which doesn't exist: its 2 scenarios are not counted\./);
  assert.equal(result.verdict, "Failed");
});

test("Server source: with its own backend, an application whose frontend calls the MDE runtime fails, and names the file", async () => {
  const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
  write(project, "app/backend/package.json", "{}");
  write(project, "app/frontend/src/services/api.js", "export const list = (e) => fetch(`http://localhost:3091/data/${e}`);\n");
  write(project, "app/frontend/src/pages/List.jsx", "import { list } from '../services/api';\n");
  await verify({ project });
  const data = JSON.parse(fs.readFileSync(path.join(project, "evidence/package.json"), "utf8"));
  const item = data.groups.flatMap((g) => g.items).find((i) => i.id === "server-source");
  assert.equal(item.status, "failed");
  assert.match(item.detail, /its frontend calls the MDE runtime: app\/frontend\/src\/services\/api\.js reads \/data\//);
});

test("Server source: SERVER_SOURCE=api with no runtime calls passes; a prototype on the runtime passes; api while calling the runtime fails", async () => {
  const run = async (env, apiJs, backend) => {
    const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
    if (backend) write(project, "app/backend/package.json", "{}");
    write(project, ".env", env);
    write(project, "app/frontend/src/services/api.js", apiJs);
    await verify({ project });
    const data = JSON.parse(fs.readFileSync(path.join(project, "evidence/package.json"), "utf8"));
    return data.groups.flatMap((g) => g.items).find((i) => i.id === "server-source").status;
  };
  assert.equal(await run("SERVER_SOURCE=api\nAPI_BASE=/api\n", "export const list = (e) => fetch('/api/' + e);\n", true), "passed");
  assert.equal(await run("SERVER_SOURCE=runtime\n", "export const list = (e) => fetch(`${base}/data/${e}`);\n", false), "passed");
  assert.equal(await run("SERVER_SOURCE=api\n", "export const list = (e) => fetch(`${base}/data/${e}`);\n", false), "failed");
});

test("Page set: a Design Spec (specs/design/page-set.md); still in specs/architecture/ui.md it is partial, with where it belongs; absent it is missing", async () => {
  const status = async (files) => {
    const project = app({ "mde:build": "node -e \"0\"", "mde:test": "node -e \"0\"" });
    write(project, "app/frontend/index.html", "<html></html>");
    for (const [f, text] of Object.entries(files)) write(project, f, text);
    await verify({ project });
    const data = JSON.parse(fs.readFileSync(path.join(project, "evidence/package.json"), "utf8"));
    const i = data.groups.flatMap((g) => g.items).find((x) => x.id === "page-set");
    return [i.status, i.detail];
  };
  assert.deepEqual(await status({ "specs/design/page-set.md": "# Page set\n" }), ["present", "recorded in specs/design/page-set.md"]);
  assert.deepEqual(await status({ "specs/architecture/ui.md": "## Prototype page set\n" }), ["partial", "recorded in specs/architecture/ui.md; it belongs in specs/design/page-set.md"]);
  assert.equal((await status({}))[0], "missing");
});
