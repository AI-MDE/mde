// Test coverage of the MDE tools, end to end: the Node tests (server, runtime, CLI) and the browser
// tests (the Workbench client in Chromium, and the server they drive), merged into one report in
// coverage-report/ (index.html, coverage-summary.json, coverage-summary.md).
//
//   npm run test:coverage            all tests
//   npm run test:coverage -- browser only the browser tests
//   npm run test:coverage -- node    only the Node tests
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { CoverageReport } from "monocart-coverage-reports";
import { coverageOptions, TOOLS } from "../src/workbench/test/coverage/options.js";

const which = process.argv[2] || "all";
const raw = path.join(TOOLS, ".coverage-raw");
fs.rmSync(raw, { recursive: true, force: true });
fs.rmSync(coverageOptions.outputDir, { recursive: true, force: true });

const run = (label, command, args, env) => {
  console.log(`\n== ${label}`);
  // npx is a .cmd shim on Windows, which needs a shell; node itself does not (its path may hold spaces).
  const result = spawnSync(command, args, { cwd: TOOLS, stdio: "inherit", shell: process.platform === "win32" && command === "npx", env: { ...process.env, ...env } });
  return result.status ?? 1;
};

const failures = [];
if (which === "all" || which === "node") {
  // Node writes its V8 coverage of every process (the test runner and each test file's) here.
  const status = run("Node tests", process.execPath, ["--test", "src/workbench/test/*.test.js", "src/workbench/test/runtime-contract/*.test.js", "src/workbench/src/families/*/test/*.test.js"], { NODE_V8_COVERAGE: path.join(raw, "node") });
  if (status) failures.push("Node tests");
}
if (which === "all" || which === "browser") {
  // The browser fixture adds Chromium's coverage itself; the Workbench servers the tests boot run
  // inside Playwright's workers, whose Node coverage lands here.
  const status = run("Browser tests", "npx", ["playwright", "test", "--config", "src/workbench/playwright.config.js", "--reporter=line"], { MDE_COVERAGE: "1", NODE_V8_COVERAGE: path.join(raw, "browser-server") });
  if (status) failures.push("browser tests");
}

const report = new CoverageReport(coverageOptions);
for (const dir of ["node", "browser-server"]) {
  const full = path.join(raw, dir);
  if (fs.existsSync(full)) await report.addFromDir(full);
}
const results = await report.generate();
console.log(`\nReport: ${path.join(coverageOptions.outputDir, "index.html")}`);
if (failures.length) console.log(`Some tests failed: ${failures.join(", ")} (coverage still reported).`);
if (!results) process.exitCode = 1;
