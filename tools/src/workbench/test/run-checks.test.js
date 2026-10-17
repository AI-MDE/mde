// The run and source rows, as the Features' checks measure them: what the application leaves behind
// (scripts, logs, configuration files) by their steps; what is in its source by its own linter's
// report (SARIF), each lint rule tagged with the Check it enforces.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rowsOf } from "./checks-support.js";

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-run-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2));
  }
  return root;
}
const problems = (r) => (r?.failures || []).join("\n");
// A lint report with one rule per Check id given, and these results.
const sarif = (rules, results = []) => ({ version: "2.1.0", runs: [{ tool: { driver: { name: "eslint", rules: Object.entries(rules).map(([id, check]) => ({ id, properties: { tags: [`mde:${check}`] } })) } },
  results: results.map(([ruleId, uri, line, suppressed]) => ({ ruleId, message: { text: `${ruleId} here` }, locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine: line } } }], ...(suppressed ? { suppressions: [{ kind: "inSource" }] } : {}) })) }] });

test("run: scripts, start and health, configuration keys, readiness logs, from what the application leaves", async () => {
  const r = Object.fromEntries(await rowsOf(project({
    "package.json": { name: "shop", scripts: { "mde:build": "node build.mjs", "mde:test": "echo ok", "mde:start": "node start.mjs && npm run db:reset" } },
    ".env": "API_PORT=3456\nSECRET_KEY=x\n",
    ".env.example": "API_PORT=3456\n",
    "app/backend/package.json": { dependencies: { pg: "8" } },
    "evidence/tests/logs/start.log": "command start\nexit 1\n",
  })));
  assert.match(problems(r["runtime-scripts"]), /no `mde:install` script/);
  assert.match(problems(r["runtime-scripts"]), /`mde:test` does nothing/);
  assert.match(problems(r["runtime-scripts"]), /`mde:start` runs a destructive reset/);
  assert.match(problems(r["start-and-health"]), /the last start ended with exit 1/);
  assert.match(problems(r.configuration), /`SECRET_KEY` is not listed in \.env\.example/);
  assert.match(problems(r["readiness-logs"]), /env-check\.log/);
});

test("lint: a Check is proved by the lint rules tagged for it: no finding passes, a finding fails with its place, no report or no rule is missing", async () => {
  const files = { "package.json": { name: "shop", scripts: {} }, "app/backend/src/a.ts": "export {};\n" };
  const none = Object.fromEntries(await rowsOf(project(files)));
  assert.equal(none.logging.status, "missing");
  assert.match(none.logging.detail, /no lint report/);
  const clean = Object.fromEntries(await rowsOf(project({ ...files, "evidence/tests/lint.sarif": sarif({ "no-console": "one-logger", "no-warning-comments": "no-placeholders" }) })));
  assert.equal(clean.logging.status, "passed");
  assert.equal(clean["no-placeholders"].status, "passed");
  assert.equal(clean["imports-declared"].status, "missing", "no rule is tagged for it");
  assert.match(clean["imports-declared"].detail, /no lint rule is tagged `mde:imports-declared`/);
  const found = Object.fromEntries(await rowsOf(project({ ...files, "evidence/tests/lint.sarif": sarif({ "no-console": "one-logger" }, [["no-console", "app/backend/src/a.ts", 3], ["no-console", "app/backend/src/b.ts", 9, true]]) })));
  assert.equal(found.logging.status, "failed");
  assert.match(problems(found.logging), /app\/backend\/src\/a\.ts:3: no-console here/);
  assert.doesNotMatch(problems(found.logging), /b\.ts/, "a suppressed finding is said, not failed");
});

test("server source: .env says where the pages read, api or runtime; the application's linter says only the data-access module calls a source", async () => {
  const base = { "package.json": { name: "shop" }, "app/backend/package.json": "{}", "app/frontend/src/main.js": "export {};\n" };
  const wrongSource = Object.fromEntries(await rowsOf(project({ ...base, ".env": "SERVER_SOURCE=mock\n" })));
  assert.equal(wrongSource["server-source"].status, "failed");
  assert.match(problems(wrongSource["server-source"]), /SERVER_SOURCE=mock in \.env: it must be api .* or runtime/);
  // With its own backend, the application may still read from the runtime: .env alone chooses.
  const onRuntime = Object.fromEntries(await rowsOf(project({ ...base, ".env": "SERVER_SOURCE=runtime\n", "evidence/tests/lint.sarif": sarif({ "no-restricted-syntax": "frontend-reads-own-api" }) })));
  assert.equal(onRuntime["server-source"].status, "passed");
  const calls = sarif({ "no-restricted-syntax": "frontend-reads-own-api" }, [["no-restricted-syntax", "app/frontend/src/services/api.js", 1]]);
  const callsRuntime = Object.fromEntries(await rowsOf(project({ ...base, ".env": "SERVER_SOURCE=api\n", "evidence/tests/lint.sarif": calls })));
  assert.equal(callsRuntime["server-source"].status, "failed");
  assert.match(problems(callsRuntime["server-source"]), /app\/frontend\/src\/services\/api\.js:1/);
  const ok = Object.fromEntries(await rowsOf(project({ ...base, ".env": "SERVER_SOURCE=api\n", "evidence/tests/lint.sarif": sarif({ "no-restricted-syntax": "frontend-reads-own-api" }) })));
  assert.equal(ok["server-source"].status, "passed");
  const noUi = Object.fromEntries(await rowsOf(project({ "package.json": { name: "shop" }, ".env": "SERVER_SOURCE=api\n" })));
  assert.equal(noUi["server-source"], undefined, "without a user interface the row is not this application's");
});

test("every row the checks measure is defined by a Target of the Method, with its title and what it proves", async () => {
  const { evidenceRows } = await import("../../cli/evidence-outline.mjs");
  const { methodDir } = await import("./checks-support.js");
  const rows = evidenceRows(os.tmpdir());
  const catalogue = JSON.parse(fs.readFileSync(path.join(methodDir, "targets", "catalogue.json"), "utf8"));
  const measured = [...new Set(catalogue.flatMap((t) => (t.checks || []).filter((c) => c.route).flatMap((c) => c.measures || [])))];
  const titles = new Set([...rows.values()].map((r) => r.title));
  assert.deepEqual(measured.filter((title) => !titles.has(title)), [], "a Check names a row its Target's ## Evidence table defines");
  const written = ["build", "tests", "suite", "audit", "feature-checks"];
  assert.deepEqual(written.filter((id) => !rows.get(id)?.title || !rows.get(id)?.proves || !rows.get(id)?.target), [], "a row the tools write is defined in a Target's ## Evidence table");
});
